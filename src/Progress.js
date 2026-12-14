const PROGRESS_HISTORY_PROP = 'progressHistory';
const PROGRESS_PARTS_PROP = 'progressParts';
const PROGRESS_STAGES_PROP = 'progressStages';
const PROGRESS_PAGES_PROP = 'progressPages';
const PROGRESS_SEEN_PROP = 'progressSeen';
const PROGRESS_CONGRATS_PROP = 'progressCongrats';
const PROGRESS_STAGE_RANK = { halfPages: 7, parts: 8, bibClean: 12, minPages: 20, allClean: 30 };
const PROGRESS_WORD_MARKS = [1000, 5000, 10000];
const PROGRESS_WORD_STEP = 5000;
const PROGRESS_CLEAN_MIN_WORDS = 5000;
const PROGRESS_HISTORY_DAYS = 120;
const PROGRESS_CHART_DAYS = 30;
const PROGRESS_MAX_PARTS = 40;
const PROGRESS_TITLE_CHARS = 120;
const PROGRESS_KEY_CHARS = 40;
const PROGRESS_DAY_MS = 86400000;

function progressDayValue_(day) {
  const parts = String(day).split('-').map(Number);
  return Date.UTC(parts[0], parts[1] - 1, parts[2]);
}

function progressDays_(from, to) {
  return Math.round((progressDayValue_(to) - progressDayValue_(from)) / PROGRESS_DAY_MS);
}

function progressShiftDay_(day, days) {
  return new Date(progressDayValue_(day) + days * PROGRESS_DAY_MS).toISOString().slice(0, 10);
}

function progressCounted_(role) {
  return role !== 'skip' && role !== 'abstract';
}

function progressCount_(items) {
  const headings = items.filter(function (item) { return item.level; });
  const counted = headings.filter(function (h) { return progressCounted_(h.role); });
  const chapter = counted.filter(function (h) { return styleChapter_(h.text); })[0];
  const partLevel = chapter ? chapter.level : counted.reduce(function (min, h) { return Math.min(min, h.level); }, 7);
  const parts = [];
  let current = null;
  let role = null;
  let words = 0;
  items.forEach(function (item) {
    if (item.level) {
      role = item.role;
      if (item.level <= partLevel) {
        current = progressCounted_(item.role) ? { title: item.text.trim().slice(0, PROGRESS_TITLE_CHARS), words: 0 } : null;
        if (current) parts.push(current);
      }
      return;
    }
    if (!progressCounted_(role) || parseKeywords_(item.text)) return;
    const count = countWords_(item.text);
    if (!count) return;
    words += count;
    if (!current && !parts.length) {
      current = { title: '', words: 0 };
      parts.push(current);
    }
    if (current) current.words += count;
  });
  return { words: words, parts: parts.slice(0, PROGRESS_MAX_PARTS) };
}

function progressHistory_(history, today, words) {
  const kept = (history || []).filter(function (entry) {
    return entry[0] !== today && progressDays_(entry[0], today) > 0 && progressDays_(entry[0], today) < PROGRESS_HISTORY_DAYS;
  });
  return kept.concat([[today, words]]).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
}

function progressDelta_(history, today, words) {
  const earlier = (history || []).filter(function (entry) { return entry[0] < today; });
  if (!earlier.length) return null;
  const last = earlier[earlier.length - 1];
  return { words: words - last[1], days: progressDays_(last[0], today) };
}

function progressChart_(history, today) {
  const from = progressShiftDay_(today, 1 - PROGRESS_CHART_DAYS);
  const points = (history || []).filter(function (entry) { return entry[0] >= from && entry[0] <= today; })
    .map(function (entry) { return { day: progressDays_(from, entry[0]), words: entry[1] }; });
  return { from: from, days: PROGRESS_CHART_DAYS, points: points };
}

function progressPartDeltas_(stored, today, parts) {
  const map = {};
  const seen = {};
  const keys = parts.map(function (part) {
    const base = part.title.slice(0, PROGRESS_KEY_CHARS);
    seen[base] = (seen[base] || 0) + 1;
    return seen[base] > 1 ? base + '#' + seen[base] : base;
  });
  parts.forEach(function (part, i) { map[keys[i]] = part.words; });
  const previous = stored ? (stored.day === today ? stored.prev : stored.parts) : null;
  return {
    stored: { day: today, parts: map, prev: previous || null },
    deltas: parts.map(function (part, i) {
      return previous && Object.prototype.hasOwnProperty.call(previous, keys[i]) ? part.words - previous[keys[i]] : null;
    }),
  };
}

function progressWordMarks_(words) {
  const marks = PROGRESS_WORD_MARKS.slice();
  const last = PROGRESS_WORD_MARKS[PROGRESS_WORD_MARKS.length - 1];
  for (let mark = last + PROGRESS_WORD_STEP; mark <= words; mark += PROGRESS_WORD_STEP) marks.push(mark);
  return marks.filter(function (mark) { return mark <= words; });
}

function progressNextWords_(words) {
  const next = PROGRESS_WORD_MARKS.filter(function (mark) { return mark > words; })[0];
  return next || (Math.floor(words / PROGRESS_WORD_STEP) + 1) * PROGRESS_WORD_STEP;
}

function progressPagesReached_(pages, target) {
  if (!pages || !target) return false;
  return pages.exact ? pages.count >= target : pages.count >= target * PAGE_SAFE_FACTOR;
}

function progressChecks_(checks) {
  if (!checks || typeof checks !== 'object') return null;
  const bibFix = Number(checks.bibFix);
  if (!(bibFix >= 0)) return null;
  const fix = checks.fix === null ? null : Number(checks.fix);
  return { fix: fix >= 0 ? fix : null, bibFix: bibFix, bibEntries: Math.max(0, Number(checks.bibEntries) || 0), award: checks.award === true };
}

function progressReached_(stats) {
  const reached = progressWordMarks_(stats.words).map(function (mark) { return 'words' + mark; });
  if (stats.minPages && progressPagesReached_(stats.pages, stats.minPages / 2)) reached.push('halfPages');
  if (stats.minPages && progressPagesReached_(stats.pages, stats.minPages)) reached.push('minPages');
  if (stats.partsRequired && !stats.partsMissing.length) reached.push('parts');
  if (stats.checks && stats.checks.award && stats.words >= PROGRESS_CLEAN_MIN_WORDS) {
    if (stats.checks.bibEntries && !stats.checks.bibFix) reached.push('bibClean');
    if (stats.checks.fix === 0) reached.push('allClean');
  }
  return reached;
}

function progressRank_(id) {
  const words = /^words(\d+)$/.exec(id);
  return words ? Number(words[1]) / 1000 : PROGRESS_STAGE_RANK[id] || 0;
}

function progressStages_(stats, stored, today) {
  const dates = Object.assign({}, stored || {});
  const fresh = progressReached_(stats).filter(function (id) { return !dates[id]; });
  fresh.forEach(function (id) { dates[id] = today; });
  const done = Object.keys(dates).map(function (id) { return { id: id, date: dates[id], done: true }; })
    .sort(function (a, b) { return a.date === b.date ? progressRank_(a.id) - progressRank_(b.id) : a.date < b.date ? -1 : 1; });
  const todo = [];
  let next = progressNextWords_(stats.words);
  while (dates['words' + next]) next = progressNextWords_(next);
  todo.push({ id: 'words' + next, left: { words: next - stats.words } });
  const pagesLeft = function (target) {
    if (!stats.pages) return {};
    return stats.pages.count < target ? { pages: Math.ceil(target - stats.pages.count) } : { confirm: true };
  };
  if (stats.minPages && !dates.halfPages) todo.push({ id: 'halfPages', left: pagesLeft(stats.minPages / 2) });
  if (stats.partsRequired && !dates.parts) todo.push({ id: 'parts', left: { missing: stats.partsMissing } });
  if (stats.minPages && !dates.minPages) todo.push({ id: 'minPages', left: pagesLeft(stats.minPages) });
  const checks = stats.checks;
  if (!dates.bibClean) {
    todo.push({ id: 'bibClean', left: stats.words < PROGRESS_CLEAN_MIN_WORDS ? { minWords: PROGRESS_CLEAN_MIN_WORDS }
      : !checks ? { check: true } : !checks.bibEntries ? { noEntries: true } : { fix: checks.bibFix } });
  }
  if (!dates.allClean) {
    todo.push({ id: 'allClean', left: stats.words < PROGRESS_CLEAN_MIN_WORDS ? { minWords: PROGRESS_CLEAN_MIN_WORDS }
      : checks && checks.fix !== null ? { fix: checks.fix } : { check: true } });
  }
  return { dates: dates, fresh: fresh, list: done.concat(todo.map(function (stage) { return Object.assign(stage, { done: false }); })) };
}

function progressToast_(reached, seen, stats) {
  const candidates = reached.filter(function (id) { return seen.indexOf(id) < 0; });
  if (!candidates.length) return null;
  const best = candidates.sort(function (a, b) { return progressRank_(b) - progressRank_(a); })[0];
  const toast = { id: best, seen: reached.slice() };
  const words = /^words(\d+)$/.exec(best);
  if (words) toast.count = Number(words[1]);
  if (stats.minPages) toast.min = stats.minPages;
  if (stats.minPages && stats.pages && stats.pages.count < stats.minPages) {
    toast.pages = Math.ceil(stats.minPages - stats.pages.count);
  }
  return toast;
}

function progressToday_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function progressReadJson_(props, key) {
  const raw = props.getProperty(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    console.warn('Niepoprawny zapis ' + key + ': ' + e.message);
    return null;
  }
}

function progressItems_() {
  const body = activeDoc_().getBody();
  const paragraphs = documentParagraphs_(body, { skipTables: true });
  const items = paragraphs.map(function (p) {
    const level = headingLevel_(p.heading);
    return { level: level && p.text.trim() ? level : 0, text: p.text, role: null };
  });
  const roles = styleRoles_(items);
  const sections = sectionRoles_(items);
  items.forEach(function (item, index) {
    if (!item.level) return;
    item.role = roles[index];
    item.section = sections[index];
  });
  return { items: items, headings: items.filter(function (item) { return item.level; }) };
}

function progressPages_() {
  const state = pageState_();
  const exact = cachedPages_(state);
  if (exact !== null) return { count: exact, exact: true };
  const estimate = estimatedPages_(state);
  return estimate === null ? null : { count: estimate, exact: false };
}

function estimatedPages_(state) {
  const props = docProps_();
  const cached = progressReadJson_(props, PROGRESS_PAGES_PROP);
  if (cached && state && cached.state === state) return cached.count;
  const estimate = estimatePages_();
  if (estimate !== null && state) props.setProperty(PROGRESS_PAGES_PROP, JSON.stringify({ count: estimate, state: state }));
  return estimate;
}

function progressCongratsOn_(props) {
  return (props || userProps_()).getProperty(PROGRESS_CONGRATS_PROP) !== 'false';
}

function saveProgressCongrats(on) {
  userProps_().setProperty(PROGRESS_CONGRATS_PROP, String(on !== false));
  return getSettings();
}

function getProgress(checks, withNotice) {
  if (withNotice && !activeDocOrNull_()) return { notice: docUnavailableError_().message };
  const today = progressToday_();
  const doc = progressItems_();
  const counted = progressCount_(doc.items);
  const rules = currentStructureRules_();
  const required = parseSections_(rules.sections);
  const missing = required.filter(function (names) {
    return sectionHeadingIndex_(doc.headings, names) < 0;
  }).map(function (names) { return names[0].charAt(0).toUpperCase() + names[0].slice(1); });
  const stats = {
    words: counted.words,
    pages: counted.words ? progressPages_() : null,
    minPages: rules.minPages || 0,
    partsRequired: required.length,
    partsMissing: missing,
    checks: progressChecks_(checks),
  };
  const props = docProps_();
  const saved = progressReadJson_(props, PROGRESS_HISTORY_PROP);
  const delta = progressDelta_(saved, today, counted.words);
  const history = progressHistory_(saved, today, counted.words);
  props.setProperty(PROGRESS_HISTORY_PROP, JSON.stringify(history));
  const partDeltas = progressPartDeltas_(progressReadJson_(props, PROGRESS_PARTS_PROP), today, counted.parts);
  props.setProperty(PROGRESS_PARTS_PROP, JSON.stringify(partDeltas.stored));
  const stages = progressStages_(stats, progressReadJson_(props, PROGRESS_STAGES_PROP), today);
  if (stages.fresh.length) props.setProperty(PROGRESS_STAGES_PROP, JSON.stringify(stages.dates));
  const reached = Object.keys(stages.dates);
  const user = userProps_();
  const seen = progressReadJson_(user, PROGRESS_SEEN_PROP);
  const congrats = seen && progressCongratsOn_();
  const toast = congrats ? progressToast_(reached, seen, stats) : null;
  if (!congrats && (!seen || reached.some(function (id) { return seen.indexOf(id) < 0; }))) {
    user.setProperty(PROGRESS_SEEN_PROP, JSON.stringify(reached));
  }
  return {
    today: today,
    words: counted.words,
    delta: delta,
    pages: stats.pages,
    minPages: stats.minPages,
    minReached: progressPagesReached_(stats.pages, stats.minPages),
    parts: counted.parts.map(function (part, i) { return { title: part.title, words: part.words, delta: partDeltas.deltas[i] }; }),
    chart: progressChart_(history, today),
    stages: stages.list,
    reached: reached.length,
    toast: toast,
    history: { days: history.length, since: history[0][0] },
  };
}

function markProgressSeen(ids) {
  if (!Array.isArray(ids)) return;
  const dates = progressReadJson_(docProps_(), PROGRESS_STAGES_PROP) || {};
  const user = userProps_();
  const seen = progressReadJson_(user, PROGRESS_SEEN_PROP) || [];
  const added = ids.filter(function (id) {
    return typeof id === 'string' && Object.prototype.hasOwnProperty.call(dates, id) && seen.indexOf(id) < 0;
  });
  if (added.length) user.setProperty(PROGRESS_SEEN_PROP, JSON.stringify(seen.concat(added)));
}

function getProgressHistoryInfo() {
  return progressHistoryInfo_(docProps_());
}

function progressHistoryInfo_(props) {
  const history = progressReadJson_(props, PROGRESS_HISTORY_PROP) || [];
  return { days: history.length, since: history.length ? history[0][0] : null };
}

function clearProgressHistory() {
  const props = docProps_();
  props.deleteProperty(PROGRESS_HISTORY_PROP);
  props.deleteProperty(PROGRESS_PARTS_PROP);
  return getProgressHistoryInfo();
}
