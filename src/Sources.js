const SOURCE_INDEX_NAME = 'index.json';
const GOOGLE_DOC_MIME = 'application/vnd.google-apps.document';
const SOURCE_LIST_CACHE_PREFIX = 'sourceList:';
const SOURCE_LIST_CACHE_SECONDS = 60 * 60;

const SOURCE_TYPES = {
  'application/vnd.google-apps.document': { label: 'type.gdoc', read: 'export' },
  'application/pdf': { label: 'type.pdf', read: 'convert' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { label: 'type.word', read: 'convert' },
  'application/msword': { label: 'type.word', read: 'convert' },
  'application/vnd.oasis.opendocument.text': { label: 'type.odt', read: 'convert' },
  'application/rtf': { label: 'type.rtf', read: 'convert' },
  'text/plain': { label: 'type.text', read: 'plain' },
  'text/markdown': { label: 'type.markdown', read: 'plain' },
};

function listSources() {
  const index = readSourceIndex_(false);
  return describedSources_(currentSourceFiles_(), index);
}

function describedSources_(files, index) {
  return files
    .map(function (file) { return describeSource_(file, index.data[file.getId()]); })
    .sort(function (a, b) { return a.name.localeCompare(b.name, uiLanguage_()); });
}

function getSourceLists(fresh) {
  const listing = sourceListing_(fresh === true);
  if (!listing) return { folderName: null, cached: false, sources: [], assistant: assistantSources_([]) };
  const index = readSourceIndex_(false);
  const files = listing.files.map(sourceFileView_);
  const activeDocId = activeDocId_();
  return {
    folderName: listing.folderName,
    cached: listing.cached,
    sources: describedSources_(sourceFilesFor_(files, false, activeDocId), index),
    assistant: assistantSources_(readySources_(sourceFilesFor_(files, true, activeDocId), index)),
  };
}

function sourceListing_(fresh) {
  const folderId = getSourceFolderId_();
  const key = SOURCE_LIST_CACHE_PREFIX + folderId;
  if (!fresh) {
    const cached = sourceListCacheRead_(key);
    if (cached) return { folderName: cached.folderName, files: cached.files, cached: true };
  }
  let folder;
  let folderName;
  try {
    folder = DriveApp.getFolderById(folderId);
    folderName = folder.getName();
  } catch (e) {
    console.warn('Folder zrodel ' + folderId + ' niedostepny: ' + e.message);
    forgetFolderName_(folderId);
    forgetSourceListing_(folderId);
    return null;
  }
  rememberFolderName_(folderId, folderName);
  const found = [];
  collectFiles_(folder, found);
  const files = found.map(sourceRecord_);
  sourceListCacheWrite_(key, { folderName: folderName, files: files });
  return { folderName: folderName, files: files, cached: false };
}

function sourceRecord_(file) {
  return { id: file.getId(), name: file.getName(), mimeType: file.getMimeType(), url: file.getUrl(), modified: file.getLastUpdated().toISOString() };
}

function sourceFileView_(record) {
  return {
    getId: function () { return record.id; },
    getName: function () { return record.name; },
    getMimeType: function () { return record.mimeType; },
    getUrl: function () { return record.url; },
    getLastUpdated: function () { return new Date(record.modified); },
  };
}

function sourceListCacheRead_(key) {
  try {
    const raw = CacheService.getUserCache().get(key);
    const data = raw ? JSON.parse(raw) : null;
    return data && Array.isArray(data.files) ? data : null;
  } catch (e) {
    console.warn('Nie odczytano listy zrodel z pamieci podrecznej: ' + e.message);
    return null;
  }
}

function sourceListCacheWrite_(key, data) {
  try {
    CacheService.getUserCache().put(key, JSON.stringify(data), SOURCE_LIST_CACHE_SECONDS);
  } catch (e) {
    console.warn('Nie zapisano listy zrodel w pamieci podrecznej: ' + e.message);
    forgetSourceListing_(key.slice(SOURCE_LIST_CACHE_PREFIX.length));
  }
}

function forgetSourceListing_(folderId) {
  try {
    const id = folderId || docProps_().getProperty(PROP.SOURCE_FOLDER);
    if (id) CacheService.getUserCache().remove(SOURCE_LIST_CACHE_PREFIX + id);
  } catch (e) {
    console.warn('Nie wyczyszczono listy zrodel w pamieci podrecznej: ' + e.message);
  }
}

function cleanupSources() {
  forgetSourceListing_();
  ensureWritableDataFolder_();
  const index = readSourceIndex_(false);
  if (!index.folderId) return { removed: 0 };
  const current = {};
  currentSourceFiles_().forEach(function (file) { current[file.getId()] = true; });
  let removed = 0;
  Object.keys(index.data).forEach(function (id) {
    if (current[id]) return;
    storeTrash_(index.data[id].textFileId);
    storeTrash_(index.data[id].rawFileId);
    delete index.data[id];
    removed++;
  });
  if (removed) storeWriteJson_(index.folderId, SOURCE_INDEX_NAME, index);
  return { removed: removed };
}

function processSource(fileId) {
  forgetSourceListing_();
  ensureWritableDataFolder_();
  const index = readSourceIndex_(true);
  const file = DriveApp.getFileById(fileId);
  const previous = index.data[fileId] || {};
  const entry = {
    name: file.getName(),
    mimeType: file.getMimeType(),
    modified: file.getLastUpdated().toISOString(),
    processedAt: new Date().toISOString(),
    pipeline: TEXT_PIPELINE_VERSION,
    textFileId: previous.textFileId || null,
    rawFileId: previous.rawFileId || null,
  };
  try {
    const raw = extractText_(file, index.folderId);
    const cleaned = cleanSourceText_(raw);
    entry.rawFileId = storeWriteText_(index.folderId, entry.rawFileId, file.getName() + ' (surowy).txt', raw);
    entry.textFileId = storeWriteText_(index.folderId, entry.textFileId, file.getName() + '.txt', cleaned.text);
    entry.chars = cleaned.text.length;
    entry.pages = cleaned.pages;
    entry.status = cleaned.text ? 'ok' : 'empty';
  } catch (e) {
    console.error('Przetwarzanie ' + file.getName() + ': ' + e.message);
    entry.status = 'error';
    entry.errorKey = e.messageKey || 'src.readFailed';
    entry.errorParams = e.messageKey ? e.messageParams : { details: e.message };
  }
  index.data[fileId] = entry;
  storeWriteJson_(index.folderId, SOURCE_INDEX_NAME, index);
  return describeSource_(file, entry);
}

function getReadySources_(forAi) {
  const index = readSourceIndex_(false);
  return readySources_(currentSourceFiles_(forAi), index);
}

function readySources_(files, index) {
  return files
    .map(function (file) {
      const entry = index.data[file.getId()];
      if (describeSource_(file, entry).status !== 'ok') return null;
      return {
        id: file.getId(),
        name: file.getName(),
        url: file.getUrl(),
        pages: entry.pages || null,
        chars: entry.chars || 0,
        textFileId: entry.textFileId,
        doc: file.getMimeType() === GOOGLE_DOC_MIME,
      };
    })
    .filter(Boolean);
}

function readSourceIndex_(create) {
  const folderId = storeFolderId_(STORE.TEXTS, create);
  if (!folderId) return { folderId: null, fileId: null, data: {} };
  const doc = storeReadJson_(folderId, SOURCE_INDEX_NAME);
  doc.folderId = folderId;
  return doc;
}

function currentSourceFiles_(forAi) {
  const files = [];
  collectFiles_(DriveApp.getFolderById(getSourceFolderId_()), files);
  return sourceFilesFor_(files, forAi, activeDocId_());
}

function sourceFilesFor_(files, forAi, activeDocId) {
  if (activeDocId) return files.filter(function (file) { return file.getId() !== activeDocId; });
  return !forAi || aiThesisSetting_() ? files : files.filter(function (file) { return file.getMimeType() !== GOOGLE_DOC_MIME; });
}

function thesisSourceRisk_(sources) {
  return sources.some(function (s) { return s.doc; }) && !activeDocId_();
}

function collectFiles_(folder, out) {
  const files = folder.searchFiles('trashed = false');
  while (files.hasNext()) out.push(files.next());
  const folders = folder.searchFolders('trashed = false');
  while (folders.hasNext()) {
    const sub = folders.next();
    if (!isDataFolderName_(sub.getName())) collectFiles_(sub, out);
  }
}

function describeSource_(file, entry) {
  const type = SOURCE_TYPES[file.getMimeType()];
  const item = {
    id: file.getId(),
    name: file.getName(),
    type: type ? t_(type.label) : file.getMimeType(),
    url: file.getUrl(),
    status: 'pending',
    chars: null,
    pages: null,
    error: null,
  };
  if (!type) {
    item.status = 'unsupported';
  } else if (entry && entry.modified !== file.getLastUpdated().toISOString()) {
    item.status = 'changed';
  } else if (entry && entry.pipeline !== TEXT_PIPELINE_VERSION) {
    item.status = 'outdated';
  } else if (entry) {
    item.status = entry.status;
    item.chars = entry.chars || null;
    item.pages = entry.pages || null;
    item.error = entry.errorKey ? t_(entry.errorKey, entry.errorParams) : null;
  }
  return item;
}

function extractText_(file, workFolderId) {
  const type = SOURCE_TYPES[file.getMimeType()];
  if (!type) throw userError_('src.unsupported');
  if (type.read === 'export') return exportAsText_(file.getId());
  if (type.read === 'plain') return file.getBlob().getDataAsString('UTF-8');
  return convertAndExport_(file, workFolderId);
}

function convertAndExport_(file, workFolderId) {
  let copy;
  try {
    copy = Drive.Files.copy(
      { name: 'PDZ (tymczasowy) – ' + file.getName(), mimeType: MimeType.GOOGLE_DOCS, parents: [workFolderId] },
      file.getId(),
      { ocrLanguage: 'pl', supportsAllDrives: true }
    );
  } catch (e) {
    if (isAppGrantError_(e)) {
      forgetDataFolder_();
      throw userError_('store.err.foreign');
    }
    throw userError_('src.convertFailed', { details: e.message });
  }
  try {
    return exportAsText_(copy.id);
  } finally {
    storeTrash_(copy.id);
  }
}

function exportAsText_(fileId) {
  const url = 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '/export?mimeType=text%2Fplain';
  const response = UrlFetchApp.fetch(url, {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true,
  });
  if (response.getResponseCode() !== 200) {
    throw userError_('src.exportFailed', { code: response.getResponseCode() });
  }
  return response.getContentText('UTF-8');
}
