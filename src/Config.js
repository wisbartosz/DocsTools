const PROP = {
  API_KEY: 'geminiApiKey',
  MODEL: 'geminiModel',
  AI_NOTICE: 'aiNoticeAccepted',
  UI_LANGUAGE: 'uiLanguage',
  SOURCE_FOLDER: 'sourceFolderId',
  SOURCE_FOLDER_NAME: 'sourceFolderName',
  DATA_FOLDER: 'dataFolderId',
  FALLBACK: 'geminiFallback',
  AI_ENABLED: 'aiEnabled',
  AI_THESIS: 'aiThesisText',
};

function userProps_() {
  return PropertiesService.getUserProperties();
}

function docProps_() {
  return PropertiesService.getDocumentProperties();
}

function propsSnapshot_(props) {
  const values = props.getProperties();
  return {
    getProperty: function (key) {
      return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : null;
    },
  };
}

function getSettings() {
  const user = propsSnapshot_(userProps_());
  const doc = propsSnapshot_(docProps_());
  const folderId = doc.getProperty(PROP.SOURCE_FOLDER) || '';
  const structure = readStructureRules_(doc);
  return {
    hasApiKey: !!user.getProperty(PROP.API_KEY),
    model: user.getProperty(PROP.MODEL) || '',
    fallback: user.getProperty(PROP.FALLBACK) !== 'false',
    aiNoticeAccepted: user.getProperty(PROP.AI_NOTICE) === 'true',
    aiEnabled: aiEnabled_(user),
    aiThesis: aiThesisSetting_(user),
    progressCongrats: progressCongratsOn_(user),
    chatHistory: chatHistoryOn_(user),
    chatArchive: chatArchiveOn_(user),
    progressHistory: progressHistoryInfo_(doc),
    uiLanguageSetting: savedUiLanguage_(user),
    updateUrl: updateUrl_(),
    sourceFolderId: folderId,
    sourceFolderName: folderId ? sourceFolderName_(folderId, doc) : null,
    structureType: structure ? structure.type : normalizeStructureRules_({ type: savedStructureType_(doc) }).type,
    skipTitlePage: skipTitlePage_(doc),
  };
}

function sourceFolderName_(folderId, props) {
  const stored = storedFolderName_(folderId, props);
  if (stored !== null) return stored;
  try {
    const name = DriveApp.getFolderById(folderId).getName();
    rememberFolderName_(folderId, name);
    return name;
  } catch (e) {
    return null;
  }
}

function storedFolderName_(folderId, props) {
  try {
    const saved = JSON.parse((props || docProps_()).getProperty(PROP.SOURCE_FOLDER_NAME) || 'null');
    return saved && saved.id === folderId && typeof saved.name === 'string' ? saved.name : null;
  } catch (e) {
    return null;
  }
}

function rememberFolderName_(folderId, name) {
  const props = docProps_();
  const value = JSON.stringify({ id: folderId, name: name });
  if (props.getProperty(PROP.SOURCE_FOLDER_NAME) !== value) props.setProperty(PROP.SOURCE_FOLDER_NAME, value);
}

function forgetFolderName_(folderId) {
  if (storedFolderName_(folderId) !== null) docProps_().deleteProperty(PROP.SOURCE_FOLDER_NAME);
}

function saveApiKey(key) {
  const value = String(key || '').trim();
  if (!value) throw userError_('err.apiKeyEmpty');
  userProps_().setProperty(PROP.API_KEY, value);
  return getSettings();
}

function clearApiKey() {
  userProps_().deleteProperty(PROP.API_KEY);
  return getSettings();
}

function saveModel(model) {
  const value = String(model || '').trim();
  if (!value) throw userError_('err.modelEmpty');
  userProps_().setProperty(PROP.MODEL, value);
  return getSettings();
}

function acceptAiNotice(thesis) {
  const props = userProps_();
  props.setProperty(PROP.AI_NOTICE, 'true');
  if (typeof thesis === 'boolean') props.setProperty(PROP.AI_THESIS, String(thesis));
  return getSettings();
}

function saveAiSettings(enabled, thesis) {
  const props = userProps_();
  props.setProperty(PROP.AI_ENABLED, String(enabled !== false));
  if (typeof thesis === 'boolean') props.setProperty(PROP.AI_THESIS, String(thesis));
  return getSettings();
}

function aiEnabled_(props) {
  return (props || userProps_()).getProperty(PROP.AI_ENABLED) !== 'false';
}

function aiThesisSetting_(props) {
  return (props || userProps_()).getProperty(PROP.AI_THESIS) !== 'false';
}

function requireAi_() {
  if (!aiEnabled_()) throw userError_('ai.err.disabled');
}

function requireThesisAi_() {
  requireAi_();
  if (!aiThesisSetting_()) throw userError_('ai.err.thesisDisabled');
}

function saveSourceFolder(input) {
  const id = parseDriveId_(input);
  if (!id) throw userError_('err.folderInvalid');
  let name;
  try {
    name = DriveApp.getFolderById(id).getName();
  } catch (e) {
    throw userError_('err.folderNotFound');
  }
  const props = docProps_();
  if (props.getProperty(PROP.SOURCE_FOLDER) !== id) {
    props.setProperty(PROP.SOURCE_FOLDER, id);
    props.deleteProperty(PROP.DATA_FOLDER);
  }
  rememberFolderName_(id, name);
  forgetSourceListing_(id);
  return getSettings();
}

function getApiKey_() {
  const key = userProps_().getProperty(PROP.API_KEY);
  if (!key) throw userError_('err.noApiKey');
  return key;
}

function getModel_() {
  const model = userProps_().getProperty(PROP.MODEL);
  if (!model) throw userError_('err.noModel');
  return model;
}

function getSourceFolderId_() {
  const id = docProps_().getProperty(PROP.SOURCE_FOLDER);
  if (!id) throw userError_('err.noFolder');
  return id;
}

function parseDriveId_(input) {
  const text = String(input || '').trim();
  const fromUrl = text.match(/\/folders\/([A-Za-z0-9_-]+)/) || text.match(/[?&]id=([A-Za-z0-9_-]+)/);
  if (fromUrl) return fromUrl[1];
  return /^[A-Za-z0-9_-]{10,}$/.test(text) ? text : null;
}

function readRulesProp_(prop, normalize, props) {
  const raw = (props || docProps_()).getProperty(prop);
  if (!raw) return null;
  try {
    return normalize(JSON.parse(raw));
  } catch (e) {
    console.warn('Niepoprawny zapis ' + prop + ': ' + e.message);
    return null;
  }
}

function writeRulesProp_(prop, rules, defaults) {
  const isDefault = JSON.stringify(rules) === JSON.stringify(defaults);
  if (isDefault) docProps_().deleteProperty(prop);
  else docProps_().setProperty(prop, JSON.stringify(rules));
  return { rules: rules, isDefault: isDefault };
}

function saveRequirementRules(input) {
  const source = input || {};
  const structure = normalizeStructureRules_(source.structure);
  const parts = {
    format: [FORMAT_RULES_PROP, normalizeFormatRules_(source.format), defaultFormatRules_()],
    structure: [STRUCTURE_RULES_PROP, structure, defaultStructureRules_(structure.type)],
    bibliography: [BIB_RULES_PROP, normalizeBibliographyRules_(source.bibliography), getDefaultBibliographyRules()],
    style: [STYLE_RULES_PROP, normalizeStyleRules_(source.style), getDefaultStyleRules()],
    editorial: [EDIT_RULES_PROP, normalizeEditorialRules_(source.editorial), getDefaultEditorialRules()],
  };
  const values = {};
  values[STRUCTURE_TYPE_PROP] = structure.type;
  const removed = [];
  const result = {};
  Object.keys(parts).forEach(function (key) {
    const prop = parts[key][0];
    const rules = parts[key][1];
    const isDefault = JSON.stringify(rules) === JSON.stringify(parts[key][2]);
    if (isDefault) removed.push(prop);
    else values[prop] = JSON.stringify(rules);
    result[key] = { rules: rules, isDefault: isDefault };
  });
  const props = docProps_();
  props.setProperties(values);
  removed.forEach(function (prop) { props.deleteProperty(prop); });
  return result;
}
