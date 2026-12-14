const CHAT_KEY = { META: 'chat.m.', CHUNK: 'chat.c.', FILE: 'chat.f.', FOLDER: 'chat.folder', ON: 'chatHistory', ARCHIVE: 'chatArchive' };
const CHAT_CHUNK_CHARS = 8000;
const CHAT_RECENT_THREADS = 30;
const CHAT_DOC_BYTES = 120000;
const CHAT_DOC_HARD_BYTES = 200000;
const CHAT_TOTAL_BYTES = 380000;
const CHAT_TOTAL_HARD_BYTES = 440000;
const CHAT_LOCK_MS = 30000;
const CHAT_ARCHIVE_FOLDER_NAME = 'PDZ \u2013 archiwum rozm\u00f3w';
const CHAT_MAX_LABEL_CHARS = 4000;
const CHAT_MAX_SOURCE_NAMES = 100;
const CHAT_ID = /^[a-z0-9]{8,40}$/;
const CHAT_MODES = ['sources', 'gemini', 'search'];
const CHAT_SEARCH_HITS = 5;
const CHAT_THREAD_BYTES = 250000;

function chatHistoryOn_(props) {
  return (props || userProps_()).getProperty(CHAT_KEY.ON) !== 'false';
}

function chatArchiveOn_(props) {
  return (props || userProps_()).getProperty(CHAT_KEY.ARCHIVE) !== 'false';
}

function saveChatSettings(history, archive) {
  const props = userProps_();
  props.setProperty(CHAT_KEY.ON, String(history !== false));
  props.setProperty(CHAT_KEY.ARCHIVE, String(archive !== false));
  return getSettings();
}

function chatDocId_() {
  return activeDocId_();
}

function chatOffSummary_(extra) {
  return Object.assign({ ver: 0, archived: 0, off: true }, extra || {});
}

function chatEncode_(threads) {
  const json = JSON.stringify({ threads: threads });
  return Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(json, 'application/json')).getBytes());
}

function chatDecode_(text) {
  const blob = Utilities.newBlob(Utilities.base64Decode(text), 'application/x-gzip');
  return JSON.parse(Utilities.ungzip(blob).getDataAsString('UTF-8'));
}

function chatReadState_(all, docId) {
  let meta = null;
  try {
    meta = JSON.parse(all[CHAT_KEY.META + docId] || 'null');
  } catch (e) {
    meta = null;
  }
  const state = { meta: meta || { ver: 0, n: 0, bytes: 0, at: 0, archived: 0 }, threads: [], corrupt: false };
  if (!meta || !meta.n) return state;
  const parts = [];
  for (let i = 0; i < meta.n; i++) parts.push(all[CHAT_KEY.CHUNK + docId + '.' + i] || '');
  try {
    const data = chatDecode_(parts.join(''));
    state.threads = Array.isArray(data.threads) ? data.threads : [];
  } catch (e) {
    console.warn('Historia rozmow nieczytelna, zaczynam od pustej: ' + e.message);
    state.corrupt = true;
  }
  return state;
}

function chatWriteState_(props, docId, state) {
  const encoded = state.threads.length ? chatEncode_(state.threads) : '';
  const chunks = [];
  for (let i = 0; i < encoded.length; i += CHAT_CHUNK_CHARS) chunks.push(encoded.slice(i, i + CHAT_CHUNK_CHARS));
  state.meta = {
    ver: (state.meta.ver || 0) + 1,
    n: chunks.length,
    bytes: encoded.length,
    at: Date.now(),
    archived: state.meta.archived || 0,
  };
  const values = {};
  values[CHAT_KEY.META + docId] = JSON.stringify(state.meta);
  chunks.forEach(function (chunk, i) { values[CHAT_KEY.CHUNK + docId + '.' + i] = chunk; });
  props.setProperties(values);
  const prefix = CHAT_KEY.CHUNK + docId + '.';
  Object.keys(props.getProperties()).forEach(function (key) {
    if (key.indexOf(prefix) === 0 && Number(key.slice(prefix.length)) >= chunks.length) props.deleteProperty(key);
  });
  return state;
}

function chatWithLock_(action) {
  const lock = LockService.getUserLock();
  lock.waitLock(CHAT_LOCK_MS);
  try {
    return action(userProps_());
  } finally {
    lock.releaseLock();
  }
}

function chatThreadBytes_(thread) {
  return JSON.stringify(thread).length;
}

function chatOverflowCount_(state, keepLast) {
  const threads = state.threads;
  let count = Math.max(0, threads.length - CHAT_RECENT_THREADS);
  const raw = threads.reduce(function (sum, t) { return sum + chatThreadBytes_(t); }, 0);
  if (!raw || state.meta.bytes <= CHAT_DOC_BYTES) return Math.min(count, threads.length - keepLast);
  const ratio = state.meta.bytes / raw;
  let left = raw;
  for (let i = 0; i < count; i++) left -= chatThreadBytes_(threads[i]);
  while (count < threads.length - keepLast && left * ratio > CHAT_DOC_BYTES) {
    left -= chatThreadBytes_(threads[count]);
    count++;
  }
  return Math.min(count, threads.length - keepLast);
}

function chatTotalBytes_(all) {
  return Object.keys(all).reduce(function (sum, key) {
    return key.indexOf('chat.') === 0 ? sum + key.length + String(all[key]).length : sum;
  }, 0);
}

function chatNeedsArchive_(state, all) {
  return chatOverflowCount_(state, 1) > 0 || chatTotalBytes_(all) > CHAT_TOTAL_BYTES;
}

function chatOverHard_(state, all) {
  return state.meta.bytes > CHAT_DOC_HARD_BYTES || chatTotalBytes_(all) > CHAT_TOTAL_HARD_BYTES;
}

function chatSummary_(state, extra) {
  return Object.assign({ ver: state.meta.ver, archived: state.meta.archived || 0 }, extra || {});
}

function chatCleanTurn_(save, mode, result, thesis) {
  const label = String(save.label || '').slice(0, CHAT_MAX_LABEL_CHARS);
  const fragment = String(save.fragment || '').slice(0, ASSISTANT_MAX_FRAGMENT_CHARS);
  const names = Array.isArray(save.sourceNames)
    ? save.sourceNames.slice(0, CHAT_MAX_SOURCE_NAMES).map(function (name) { return String(name).slice(0, 300); })
    : null;
  const turn = { id: chatId_(save.turnId), at: Date.now(), mode: mode, label: label, fragment: fragment, sourceNames: names, result: chatCleanResult_(mode, result) };
  if (thesis) turn.thesis = true;
  if (mode === 'search') turn.skipped = Math.max(0, Number(save.skipped) || 0);
  return turn;
}

function chatCleanResult_(mode, result) {
  const notes = { excerpts: !!result.excerpts, fallback: !!result.fallback, model: result.model || null };
  if (mode === 'search') return { total: result.total, files: result.files || [], context: result.context };
  if (mode === 'gemini') return Object.assign({ answer: result.answer }, notes);
  if (result.raw !== undefined) return Object.assign({ raw: result.raw }, notes);
  return Object.assign({
    found: result.found,
    answer: result.answer,
    citations: (result.citations || []).map(function (c) {
      return { sourceId: c.sourceId, sourceName: c.sourceName, known: c.known, page: c.page, location: c.location, quote: c.quote, quoteStatus: c.quoteStatus };
    }),
  }, notes);
}

function chatStoredTurn_(turn) {
  if (turn.mode !== 'search') return turn;
  const files = turn.result.files.map(function (file) {
    return Object.assign({}, file, { hits: (file.hits || []).slice(0, CHAT_SEARCH_HITS) });
  });
  return Object.assign({}, turn, { result: Object.assign({}, turn.result, { files: files }) });
}

function chatCapThread_(thread) {
  let size = chatThreadBytes_(thread);
  let keep = thread.turns.length - 1;
  while (keep > 0 && !thread.turns[keep].fragment) keep--;
  for (let i = 0; size > CHAT_THREAD_BYTES && i < keep; i++) {
    if (!thread.turns[i].fragment) continue;
    thread.turns[i] = Object.assign({}, thread.turns[i], { fragment: '' });
    size = chatThreadBytes_(thread);
  }
  while (size > CHAT_THREAD_BYTES && thread.turns.length > 1) {
    const dropped = thread.turns.shift();
    if (dropped.fragment && !thread.turns.some(function (t) { return t.fragment; })) {
      thread.turns[0] = Object.assign({}, thread.turns[0], { fragment: dropped.fragment });
    }
    size = chatThreadBytes_(thread);
  }
  return thread;
}

function chatId_(value) {
  const id = String(value || '');
  if (!CHAT_ID.test(id)) throw new Error('Bad chat id');
  return id;
}

function chatAttach_(result, save, mode, thesis) {
  if (!save) return result;
  const turn = chatCleanTurn_(save, mode, result, thesis);
  result.turn = turn;
  if (save.off || !chatHistoryOn_()) {
    result.history = { saved: false, off: true };
    return result;
  }
  if (save.localOnly) {
    result.history = { saved: false };
    return result;
  }
  try {
    const docId = chatDocId_();
    result.history = docId ? chatAppendTurn_(docId, chatId_(save.threadId), chatStoredTurn_(turn), save) : { saved: false, off: true };
  } catch (e) {
    console.warn('Nie zapisano tury rozmowy: ' + e.message);
    result.history = { saved: false, failed: true };
  }
  return result;
}

function chatAppendTurn_(docId, threadId, turn, save) {
  return chatWithLock_(function (props) {
    const all = props.getProperties();
    const state = chatReadState_(all, docId);
    let thread = state.threads.filter(function (t) { return t.id === threadId; })[0];
    let taken = null;
    if (thread) {
      state.threads.splice(state.threads.indexOf(thread), 1);
    } else if (save.followUp) {
      if (state.meta.archived && save.saved) {
        taken = chatArchiveTake_(docId, threadId);
        thread = taken.thread;
        if (thread) state.meta.archived = taken.archive.threads.length - 1;
      }
      if (!thread && save.saved) return chatSummary_(state, { saved: false, gone: true });
      if (!thread && Array.isArray(save.earlier) && save.earlier.length) {
        thread = chatCleanThread_({ id: threadId, created: save.earlier[0].at, updated: turn.at, turns: save.earlier });
      }
    }
    if (!thread) thread = { id: threadId, created: turn.at, turns: [] };
    if (!thread.turns.some(function (t) { return t.id === turn.id; })) thread.turns.push(turn);
    thread.updated = turn.at;
    state.threads.push(chatCapThread_(thread));
    chatWriteState_(props, docId, state);
    if (taken && taken.thread) chatArchiveDrop_(docId, taken);
    const fresh = props.getProperties();
    const archive = chatArchiveOn_();
    const swap = !archive && !!(taken && taken.thread);
    let needsArchive = chatNeedsArchive_(state, fresh);
    if (needsArchive && (!archive || chatOverHard_(state, fresh))) {
      needsArchive = !chatSettleSafely_(props, docId, state, archive || swap);
    }
    return chatSummary_(state, { saved: true, needsArchive: needsArchive });
  });
}

function chatSettleSafely_(props, docId, state, archive) {
  try {
    chatSettle_(props, docId, state, archive);
    return true;
  } catch (e) {
    console.warn('Nie przeniesiono rozmow do archiwum: ' + e.message);
    if (!archive || chatTotalBytes_(props.getProperties()) <= CHAT_TOTAL_HARD_BYTES) return false;
    try {
      chatSettle_(props, docId, state, false);
      return true;
    } catch (e2) {
      console.warn('Nie usunieto nadmiaru rozmow: ' + e2.message);
      return false;
    }
  }
}

function chatSettle_(props, docId, state, archive) {
  const count = chatOverflowCount_(state, 1);
  if (count) {
    const moved = state.threads.slice(0, count);
    if (archive) state.meta.archived = chatArchiveAdd_(docId, moved);
    state.threads = state.threads.slice(count);
    chatWriteState_(props, docId, state);
  }
  chatEvictOthers_(props, docId, archive && chatArchiveOn_());
  return state;
}

function chatEvictOthers_(props, docId, archive) {
  let all = props.getProperties();
  if (chatTotalBytes_(all) <= CHAT_TOTAL_BYTES) return;
  const others = Object.keys(all)
    .filter(function (key) { return key.indexOf(CHAT_KEY.META) === 0 && key !== CHAT_KEY.META + docId; })
    .map(function (key) { return key.slice(CHAT_KEY.META.length); })
    .map(function (id) { return { id: id, state: chatReadState_(all, id) }; })
    .filter(function (other) { return other.state.meta.n; })
    .sort(function (a, b) { return (a.state.meta.at || 0) - (b.state.meta.at || 0); });
  for (let i = 0; i < others.length && chatTotalBytes_(all) > CHAT_TOTAL_BYTES; i++) {
    const other = others[i];
    if (archive && other.state.threads.length) other.state.meta.archived = chatArchiveAdd_(other.id, other.state.threads);
    other.state.threads = [];
    chatWriteState_(props, other.id, other.state);
    all = props.getProperties();
  }
}

function getChatHistory(knownVer) {
  const docId = chatDocId_();
  if (!docId) return chatOffSummary_({ threads: [] });
  let state = chatReadState_(userProps_().getProperties(), docId);
  if (state.corrupt) state = chatWithLock_(function (props) { return chatReadState_(props.getProperties(), docId); });
  if (knownVer !== undefined && knownVer !== null && knownVer === state.meta.ver && !state.corrupt) return chatSummary_(state, { same: true });
  return chatSummary_(state, { threads: state.threads, corrupt: state.corrupt });
}

function archiveChatHistory() {
  const docId = chatDocId_();
  if (!docId) return chatOffSummary_({ threads: [] });
  return chatWithLock_(function (props) {
    const state = chatReadState_(props.getProperties(), docId);
    chatSettle_(props, docId, state, chatArchiveOn_());
    return chatSummary_(state, { threads: state.threads });
  });
}

function deleteChatThread(threadId) {
  const id = chatId_(threadId);
  const docId = chatDocId_();
  if (!docId) return chatOffSummary_();
  return chatWithLock_(function (props) {
    const state = chatReadState_(props.getProperties(), docId);
    const before = state.threads.length;
    state.threads = state.threads.filter(function (t) { return t.id !== id; });
    if (state.threads.length === before) {
      state.meta.archived = chatArchiveRemove_(docId, id).count;
    } else if (state.meta.archived || props.getProperty(CHAT_KEY.FILE + docId)) {
      try {
        state.meta.archived = chatArchiveRemove_(docId, id).count;
      } catch (e) {
        console.warn('Nie sprawdzono archiwum przy usuwaniu: ' + e.message);
      }
    }
    chatWriteState_(props, docId, state);
    return chatSummary_(state);
  });
}

function chatCleanThread_(thread) {
  if (!thread || !Array.isArray(thread.turns) || !thread.turns.length) throw new Error('Bad chat thread');
  return {
    id: chatId_(thread.id),
    created: Number(thread.created) || Date.now(),
    updated: Number(thread.updated) || Date.now(),
    turns: thread.turns.map(function (turn) {
      if (!turn || CHAT_MODES.indexOf(turn.mode) < 0 || !turn.result) throw new Error('Bad chat turn');
      const clean = chatCleanTurn_({ turnId: turn.id, label: turn.label, fragment: turn.fragment, sourceNames: turn.sourceNames, skipped: turn.skipped }, turn.mode, turn.result, turn.thesis === true);
      clean.at = Number(turn.at) || clean.at;
      return chatStoredTurn_(clean);
    }),
  };
}

function clearChatHistory() {
  const docId = chatDocId_();
  if (!docId) return chatOffSummary_({ threads: [] });
  return chatWithLock_(function (props) {
    const state = chatReadState_(props.getProperties(), docId);
    state.threads = [];
    chatArchiveClear_(docId);
    state.meta.archived = 0;
    chatWriteState_(props, docId, state);
    return chatSummary_(state, { threads: [] });
  });
}

function getChatArchive() {
  const docId = chatDocId_();
  if (!docId) return [];
  const archive = chatArchiveRead_(docId, false);
  return archive.threads.slice().reverse().map(function (thread) {
    const first = thread.turns[0] || {};
    return { id: thread.id, label: first.label || '', mode: first.mode || 'sources', updated: thread.updated || 0, turns: thread.turns.length };
  });
}

function reviveChatThread(threadId) {
  const id = chatId_(threadId);
  const docId = chatDocId_();
  if (!docId) return chatOffSummary_({ thread: null, threads: [] });
  return chatWithLock_(function (props) {
    const taken = chatArchiveTake_(docId, id);
    const state = chatReadState_(props.getProperties(), docId);
    let thread = null;
    if (taken.thread) {
      const recent = state.threads.filter(function (t) { return t.id === id; })[0];
      thread = chatCapThread_(chatMergeThread_(taken.thread, recent));
      thread.updated = Date.now();
      state.threads = state.threads.filter(function (t) { return t.id !== id; });
      state.threads.push(thread);
      state.meta.archived = taken.archive.threads.length - 1;
    } else {
      state.meta.archived = taken.archive.threads.length;
    }
    chatWriteState_(props, docId, state);
    if (thread) chatArchiveDrop_(docId, taken);
    if (thread && !chatArchiveOn_() && chatOverflowCount_(state, 1)) chatSettleSafely_(props, docId, state, true);
    return chatSummary_(state, {
      thread: thread,
      threads: state.threads,
      needsArchive: chatArchiveOn_() && chatNeedsArchive_(state, props.getProperties()),
    });
  });
}

function chatArchiveFolderId_(create) {
  const props = userProps_();
  const saved = props.getProperty(CHAT_KEY.FOLDER);
  if (saved) {
    try {
      if (!Drive.Files.get(saved, { fields: 'id,trashed' }).trashed) return saved;
    } catch (e) {
      if (!/not ?found|404/i.test(e.message)) throw e;
      console.warn('Folder archiwum rozmow nie istnieje: ' + e.message);
    }
  }
  if (!create) return null;
  const id = Drive.Files.create({ name: CHAT_ARCHIVE_FOLDER_NAME, mimeType: MimeType.FOLDER }).id;
  props.setProperty(CHAT_KEY.FOLDER, id);
  return id;
}

function chatArchiveName_(docId) {
  return 'rozmowy-' + docId + '.json';
}

function chatArchiveRead_(docId, create) {
  const folderId = chatArchiveFolderId_(create);
  if (!folderId) return { folderId: null, doc: { fileId: null, data: {} }, threads: [] };
  const doc = chatArchiveReadSaved_(docId) || storeReadJson_(folderId, chatArchiveName_(docId));
  return { folderId: folderId, doc: doc, threads: Array.isArray(doc.data.threads) ? doc.data.threads : [] };
}

function chatArchiveReadSaved_(docId) {
  const fileId = userProps_().getProperty(CHAT_KEY.FILE + docId);
  if (!fileId) return null;
  try {
    if (Drive.Files.get(fileId, { fields: 'id,trashed' }).trashed) return null;
  } catch (e) {
    if (!/not ?found|404/i.test(e.message)) throw e;
    return null;
  }
  return { fileId: fileId, data: JSON.parse(DriveApp.getFileById(fileId).getBlob().getDataAsString('UTF-8') || '{}') };
}

function chatArchiveWrite_(docId, archive) {
  archive.doc.data = { threads: archive.threads };
  storeWriteJson_(archive.folderId, chatArchiveName_(docId), archive.doc);
  const props = userProps_();
  if (archive.doc.fileId && props.getProperty(CHAT_KEY.FILE + docId) !== archive.doc.fileId) props.setProperty(CHAT_KEY.FILE + docId, archive.doc.fileId);
  return archive.threads.length;
}

function chatMergeThread_(a, b) {
  if (!a || !b) return a || b;
  const seen = {};
  const turns = a.turns.concat(b.turns).filter(function (t) {
    if (seen[t.id]) return false;
    seen[t.id] = true;
    return true;
  });
  turns.sort(function (x, y) { return (x.at || 0) - (y.at || 0); });
  return { id: a.id, created: Math.min(a.created || b.created, b.created || a.created), updated: Math.max(a.updated || 0, b.updated || 0), turns: turns };
}

function chatArchiveAdd_(docId, threads) {
  const archive = chatArchiveRead_(docId, true);
  const old = {};
  archive.threads.forEach(function (t) { old[t.id] = t; });
  const ids = {};
  const incoming = threads.map(function (t) {
    ids[t.id] = true;
    return chatMergeThread_(t, old[t.id]);
  });
  archive.threads = archive.threads.filter(function (t) { return !ids[t.id]; }).concat(incoming);
  archive.threads.sort(function (a, b) { return (a.updated || 0) - (b.updated || 0); });
  return chatArchiveWrite_(docId, archive);
}

function chatArchiveTake_(docId, threadId) {
  const archive = chatArchiveRead_(docId, false);
  return { archive: archive, thread: archive.threads.filter(function (t) { return t.id === threadId; })[0] || null };
}

function chatArchiveDrop_(docId, taken) {
  try {
    taken.archive.threads = taken.archive.threads.filter(function (t) { return t !== taken.thread; });
    chatArchiveWrite_(docId, taken.archive);
  } catch (e) {
    console.warn('Rozmowa zostala tez w archiwum: ' + e.message);
  }
}

function chatArchiveRemove_(docId, threadId) {
  const archive = chatArchiveRead_(docId, false);
  const thread = archive.threads.filter(function (t) { return t.id === threadId; })[0] || null;
  if (!thread) return { thread: null, count: archive.threads.length };
  archive.threads = archive.threads.filter(function (t) { return t !== thread; });
  return { thread: thread, count: chatArchiveWrite_(docId, archive) };
}

function chatArchiveClear_(docId) {
  const props = userProps_();
  const saved = props.getProperty(CHAT_KEY.FILE + docId);
  const folderId = chatArchiveFolderId_(false);
  const ids = folderId ? chatArchiveFileIds_(folderId, chatArchiveName_(docId)) : [];
  if (saved && ids.indexOf(saved) < 0) ids.push(saved);
  ids.forEach(function (id) {
    try {
      Drive.Files.update({ trashed: true }, id, null, { supportsAllDrives: true });
    } catch (e) {
      if (id !== saved || !/not ?found|404/i.test(e.message)) throw e;
    }
  });
  props.deleteProperty(CHAT_KEY.FILE + docId);
}

function chatArchiveFileIds_(folderId, name) {
  const files = DriveApp.getFolderById(folderId).searchFiles('title = "' + driveQueryValue_(name) + '" and trashed = false');
  const ids = [];
  while (files.hasNext()) ids.push(files.next().getId());
  return ids;
}
