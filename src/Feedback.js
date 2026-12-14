const FEEDBACK_URL = 'https://script.google.com/macros/s/AKfycbwdEQe6JjeLi2XnQLCZpjJgY6kG95DORTJyWZLufTRO_-ROWQdPnG9XZ1cSf6JVZXYx/exec';
const FEEDBACK_MAX_CHARS = 5000;
const FEEDBACK_CLIENT_FIELDS = ['lastError', 'view', 'browser'];
const ERROR_LOG_KEY = 'errorLog';
const ERROR_LOG_MAX = 20;
const ERROR_LOG_SECONDS = 21600;
const ERROR_MESSAGE_CHARS = 200;
const ERROR_STACK_FRAMES = 5;

function sendFeedback(message, replyTo, clientContext) {
  const text = String(message || '').trim();
  if (!text) throw userError_('feedback.err.empty');
  if (text.length > FEEDBACK_MAX_CHARS) throw userError_('feedback.err.tooLong', { max: FEEDBACK_MAX_CHARS });
  const email = String(replyTo || '').trim();
  if (email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) throw userError_('feedback.err.email');

  const payload = { message: feedbackBody_(text, (clientContext || {}).errors), replyTo: email, context: feedbackContext_(clientContext || {}) };
  let result = null;
  try {
    const response = UrlFetchApp.fetch(FEEDBACK_URL, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });
    result = JSON.parse(response.getContentText());
  } catch (e) {
    console.error('Feedback relay failed: ' + e);
  }
  if (!result || !result.ok) throw userError_(result && result.error === 'busy' ? 'feedback.err.busy' : 'feedback.err.failed');
  return true;
}

function feedbackContext_(clientContext) {
  const user = userProps_();
  const context = {
    version: APP_VERSION,
    language: uiLanguage_(),
    locale: Session.getActiveUserLocale(),
    model: user.getProperty(PROP.MODEL) || '-',
    apiKey: user.getProperty(PROP.API_KEY) ? 'yes' : 'no',
    sourceFolder: docProps_().getProperty(PROP.SOURCE_FOLDER) ? 'yes' : 'no',
  };
  FEEDBACK_CLIENT_FIELDS.forEach(field => {
    if (clientContext[field]) context[field] = field === 'lastError' ? errorMessageText_(clientContext[field]) : String(clientContext[field]).slice(0, 300);
  });
  return context;
}

function feedbackBody_(text, errors) {
  const lines = String(errors || '').split('\n').map(line => line.trim()).filter(Boolean);
  if (!lines.length) return text;
  let report = t_('feedback.errors.header');
  const room = FEEDBACK_MAX_CHARS - text.length - 2;
  let count = 0;
  for (let i = 0; i < lines.length && report.length + 1 + lines[i].length <= room; i++, count++) report += '\n' + lines[i];
  return count ? text + '\n\n' + report : text;
}

function recordErrors(entries) {
  const now = new Date();
  const added = (Array.isArray(entries) ? entries : []).map(raw => errorEntry_(raw, now)).filter(Boolean);
  if (!added.length) return false;
  const cache = CacheService.getUserCache();
  cache.put(ERROR_LOG_KEY, JSON.stringify(errorLogAdd_(readErrorLog_(cache, now), added)), ERROR_LOG_SECONDS);
  return true;
}

function getErrorReport() {
  return formatErrorLog_(readErrorLog_(CacheService.getUserCache(), new Date()));
}

function readErrorLog_(cache, now) {
  try {
    const log = JSON.parse(cache.get(ERROR_LOG_KEY) || '[]');
    const since = now.getTime() - ERROR_LOG_SECONDS * 1000;
    return Array.isArray(log) ? log.filter(entry => entry && Date.parse(entry.time) >= since) : [];
  } catch (e) {
    return [];
  }
}

function errorLogAdd_(log, added) {
  return log.concat(added).slice(-ERROR_LOG_MAX);
}

function errorEntry_(raw, now) {
  if (!raw || typeof raw !== 'object') return null;
  const message = String(raw.message || '');
  const user = /^UserError:/.test(message);
  return {
    time: now.toISOString().slice(0, 19) + 'Z',
    fn: /^[A-Za-z$][\w$]{0,60}$/.test(raw.fn) ? raw.fn : '-',
    user: user,
    message: errorMessageText_(user ? message.replace(/^UserError:\s*/, '') : message),
    frames: stackFrames_(raw.stack),
  };
}

function errorMessageText_(text) {
  const masked = maskErrorText_(text);
  return masked.length > ERROR_MESSAGE_CHARS ? masked.slice(0, ERROR_MESSAGE_CHARS - 1) + '\u2026' : masked;
}

function maskErrorText_(text) {
  return String(text || '')
    .replace(/https?:\/\/\S+/gi, '[url]')
    .replace(/[^\s@<>()\[\]"',;:]+@[^\s@<>()\[\]"',;:]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/[A-Za-z0-9_-]{16,}/g, token => token.length >= 25 || (/\d/.test(token) && /[a-z]/.test(token) && /[A-Z]/.test(token)) ? '[id]' : token)
    .replace(/\s+/g, ' ')
    .trim();
}

function stackFrames_(stack) {
  const frames = [];
  String(stack || '').split('\n').forEach(line => {
    const match = /^\s*at (?:(.+?)\s*\()?([A-Za-z][\w-]{0,40}):(\d+)(?::\d+)?\)?\s*$/.exec(line);
    if (match && match[1] !== 'userError_' && frames.length < ERROR_STACK_FRAMES) frames.push(match[2] + ':' + match[3]);
  });
  return frames;
}

function formatErrorLog_(log) {
  return log.slice().reverse().map(entry => entry.time + ' ' + entry.fn
    + (entry.user ? ' ' + t_('feedback.errors.user') : '') + ': ' + entry.message
    + (entry.frames && entry.frames.length ? ' (' + entry.frames.join(', ') + ')' : '')).join('\n');
}
