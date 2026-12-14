const APP_SHORT_NAME = 'PDZ';
const APP_NAME = 'Przybornik dyplomowanej Żabki';
const APP_VERSION = '1.2.8';
const APP_REPO_URL = 'https://github.com/wisbartosz/DocsTools';

function onOpen() {
  DocumentApp.getUi()
    .createMenu(APP_SHORT_NAME)
    .addItem(t_('menu.open', { name: APP_NAME }), 'showSidebar')
    .addToUi();
}

function showSidebar() {
  const template = HtmlService.createTemplateFromFile('Sidebar');
  template.mode = 'sidebar';
  const html = template.evaluate().setTitle(APP_NAME);
  DocumentApp.getUi().showSidebar(html);
}

function appReleaseUrl_() {
  return APP_REPO_URL + '/releases/tag/v' + APP_VERSION;
}

function include_(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

function includeScript_(name) {
  return HtmlService.createTemplateFromFile(name).getRawContent();
}

function userError_(key, params) {
  const error = new Error(t_(key, params));
  error.name = 'UserError';
  error.messageKey = key;
  error.messageParams = params || null;
  return error;
}
