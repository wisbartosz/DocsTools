const PROP = {
  API_KEY: 'geminiApiKey',
  MODEL: 'geminiModel',
  AI_NOTICE: 'aiNoticeAccepted',
  UI_LANGUAGE: 'uiLanguage',
  SOURCE_FOLDER: 'sourceFolderId',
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

function getSettings() {
  const folderId = docProps_().getProperty(PROP.SOURCE_FOLDER) || '';
  let folderName = null;
  if (folderId) {
    try {
      folderName = DriveApp.getFolderById(folderId).getName();
    } catch (e) {
      folderName = null;
    }
  }
  return {
    hasApiKey: !!userProps_().getProperty(PROP.API_KEY),
    model: userProps_().getProperty(PROP.MODEL) || '',
    fallback: userProps_().getProperty(PROP.FALLBACK) !== 'false',
    aiNoticeAccepted: userProps_().getProperty(PROP.AI_NOTICE) === 'true',
    aiEnabled: aiEnabled_(),
    aiThesis: aiThesisSetting_(),
    progressCongrats: progressCongratsOn_(),
    chatHistory: chatHistoryOn_(),
    chatArchive: chatArchiveOn_(),
    progressHistory: getProgressHistoryInfo(),
    uiLanguageSetting: savedUiLanguage_(),
    updateUrl: updateUrl_(),
    sourceFolderId: folderId,
    sourceFolderName: folderName,
  };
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

function aiEnabled_() {
  return userProps_().getProperty(PROP.AI_ENABLED) !== 'false';
}

function aiThesisSetting_() {
  return userProps_().getProperty(PROP.AI_THESIS) !== 'false';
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
  let folder;
  try {
    folder = DriveApp.getFolderById(id);
    folder.getName();
  } catch (e) {
    throw userError_('err.folderNotFound');
  }
  const props = docProps_();
  if (props.getProperty(PROP.SOURCE_FOLDER) !== id) {
    props.setProperty(PROP.SOURCE_FOLDER, id);
    props.deleteProperty(PROP.DATA_FOLDER);
  }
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

function readRulesProp_(prop, normalize) {
  const raw = docProps_().getProperty(prop);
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
