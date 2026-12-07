const EDIT_KINDS = ['colloquial', 'colloquialMaybe', 'longSentence', 'repetition'];
const EDIT_INFO_KINDS = { colloquialMaybe: true, longSentence: true, repetition: true };
const EDIT_RULES_PROP = 'editorialRules';
const EDIT_RULE_OF_KIND = { colloquial: 'colloquial', colloquialMaybe: 'colloquial', longSentence: 'longSentences', repetition: 'repetitions' };
const EDIT_LONG_DEFAULT = 40;
const EDIT_LONG_MIN = 15;
const EDIT_LONG_MAX = 120;
const EDIT_PREVIEW_CHARS = 160;
const EDIT_REPEAT_DISTANCE = 8;
const EDIT_REPEAT_MIN_LETTERS = 6;
const EDIT_TERM_COUNT = 25;
const EDIT_TERM_MIN_USES = 4;
const EDIT_EDGE = '(?<![\\p{L}\\p{N}])';
const EDIT_END = '(?![\\p{L}\\p{N}])';

const EDIT_COLLOQUIAL = new RegExp(EDIT_EDGE + '(?:' + [
  'fajn\\p{L}*', 'superowo', 'spoko', 'okej', 'generalnie', 'tak naprawd\u0119',
  'og\u00f3lnie rzecz bior\u0105c', 'na maksa', 'totalnie', 'czadow\\p{L}*', 'no i', 'no wi\u0119c',
  'no c\u00f3\u017c', 'bez kitu', 'wkurz\\p{L}*', 'kumpl\\p{L}*', 'kumpel', 'dzieciak\\p{L}*', 'ola\u0107', 'olewa\\p{L}*',
].join('|') + ')' + EDIT_END, 'giu');

const EDIT_COLLOQUIAL_MAYBE = new RegExp(EDIT_EDGE + '(?:' + [
  'masa', 'mas\u0119', 'masy', 'mas\u0105', 'kasa', 'kas\u0119', 'kasy', 'kas\u0105', 'kasie', 'mn\u00f3stwo', 'kupa', 'kup\u0119',
  'strasznie', 'okropnie', 'naprawd\u0119', 'w og\u00f3le', 'troch\u0119', 'kompletnie', 'jakby', 'ci\u0119\u017cko', 'bez sensu',
  'za\u0142atwi\\p{L}*', 'go\u015b\u0107', 'go\u015bcia', 'sporo', 'super', 'ekstra', 'w sumie', 'na bank', 'ogarn\\p{L}*',
].join('|') + ')' + EDIT_END, 'giu');

const EDIT_STOPWORDS = ('r\u00f3wnie\u017c poniewa\u017c jednak jednak\u017ce natomiast bowiem kt\u00f3rych kt\u00f3rym kt\u00f3rego kt\u00f3rej kt\u00f3rzy kt\u00f3rymi '
  + 'wszystkie wszystkich wszystko wszystkim ka\u017cdego ka\u017cdej ka\u017cdym innych innymi mi\u0119dzy poprzez podczas wed\u0142ug '
  + 'przede zosta\u0142y zosta\u0142a zosta\u0142o zosta\u0142 zostanie zostan\u0105 zosta\u0107 b\u0119dzie bardziej najbardziej powinny powinien '
  + 'takich takiej takim jeszcze dlatego ponadto zar\u00f3wno w\u015br\u00f3d dzi\u0119ki jednocze\u015bnie').split(' ');

const EDIT_SUFFIXES = ['owaniami', 'owaniach', 'owaniem', 'owania', 'owanie', 'owaniu', 'niami', 'niach', 'niem', 'nia', 'nie', 'niu', 'o\u015bciami', 'o\u015bciach', 'o\u015bci', 'o\u015b\u0107', 'ami', 'ach', 'owi', 'ego', 'emu', 'ych', 'ymi',
  'ich', 'imi', 'iej', 'aj\u0105', '\u0105cy', '\u0105ca', '\u0105ce', 'om', '\u00f3w', 'ej', 'ia', 'iu', 'ii', '\u0105', '\u0119', 'a', 'e', 'i', 'o', 'u', 'y'];

function editStem_(word) {
  const lower = String(word || '').toLowerCase();
  for (let i = 0; i < EDIT_SUFFIXES.length; i++) {
    const suffix = EDIT_SUFFIXES[i];
    if (lower.length - suffix.length >= 4 && lower.slice(-suffix.length) === suffix) return lower.slice(0, -suffix.length);
  }
  return lower;
}

function editCandidate_(word) {
  return word.length >= EDIT_REPEAT_MIN_LETTERS && EDIT_STOPWORDS.indexOf(word.toLowerCase()) < 0;
}

function editTerms_(texts) {
  const counts = {};
  texts.forEach(function (text) {
    (styleMask_(text).match(/\p{L}+/gu) || []).forEach(function (word) {
      if (!editCandidate_(word)) return;
      const stem = editStem_(word);
      counts[stem] = (counts[stem] || 0) + 1;
    });
  });
  const terms = {};
  Object.keys(counts)
    .filter(function (stem) { return counts[stem] >= EDIT_TERM_MIN_USES; })
    .sort(function (a, b) { return counts[b] - counts[a]; })
    .slice(0, EDIT_TERM_COUNT)
    .forEach(function (stem) { terms[stem] = true; });
  return terms;
}

function colloquialisms_(text) {
  const masked = styleMask_(text);
  const sure = styleMatches_(EDIT_COLLOQUIAL, masked).map(function (m) { return Object.assign(m, { kind: 'colloquial' }); });
  const maybe = styleMatches_(EDIT_COLLOQUIAL_MAYBE, masked)
    .filter(function (m) { return !sure.some(function (s) { return m.start < s.end && s.start < m.end; }); })
    .map(function (m) { return Object.assign(m, { kind: 'colloquialMaybe' }); });
  return sure.concat(maybe).sort(function (a, b) { return a.start - b.start; });
}

function editWordCount_(text) {
  return (String(text || '').match(/[\p{L}\p{N}]+/gu) || []).length;
}

function longSentences_(text, limit) {
  const masked = styleMask_(text);
  const out = [];
  styleSentences_(masked).forEach(function (sentence) {
    const words = editWordCount_(sentence.text);
    if (words < limit) return;
    const lead = sentence.text.length - sentence.text.replace(/^\s+/, '').length;
    const tail = sentence.text.length - sentence.text.replace(/\s+$/, '').length;
    out.push({ kind: 'longSentence', start: sentence.start + lead, end: sentence.end - tail, words: words });
  });
  return out;
}

function repetitions_(text, terms) {
  const masked = styleMask_(text);
  const out = [];
  const last = {};
  let position = 0;
  styleSentences_(masked).forEach(function (sentence, index) {
    const pattern = /\p{L}+/gu;
    let match;
    let first = true;
    while ((match = pattern.exec(sentence.text)) !== null) {
      const word = match[0];
      const opening = first;
      first = false;
      position++;
      if (!editCandidate_(word)) continue;
      if (!opening && word.charAt(0) !== word.charAt(0).toLowerCase()) continue;
      if (word === word.toUpperCase()) continue;
      const stem = editStem_(word);
      if (terms && terms[stem]) continue;
      const start = sentence.start + match.index;
      const token = { start: start, end: start + word.length, position: position, sentence: index };
      const previous = last[stem];
      const close = previous && token.position - previous.position <= EDIT_REPEAT_DISTANCE && token.sentence - previous.sentence <= 1;
      if (close && !previous.reported) {
        token.reported = true;
        out.push({ kind: 'repetition', start: previous.start, end: token.end, first: previous, second: token });
      }
      last[stem] = token;
    }
  });
  return out;
}

function editorialIssues_(text, rules, terms) {
  const active = rules || getDefaultEditorialRules();
  const found = colloquialisms_(text)
    .concat(longSentences_(text, active.longFrom), repetitions_(text, terms))
    .filter(function (issue) { return active[EDIT_RULE_OF_KIND[issue.kind]] !== false; });
  return found.map(function (issue) { return Object.assign(issue, { match: text.slice(issue.start, issue.end) }); });
}

function editorialItem_(entry, text, issue) {
  const ref = styleRef_(entry.paragraph.location, text, issue);
  if (issue.kind === 'longSentence') {
    return { ref: ref, words: issue.words, preview: preview_(issue.match, EDIT_PREVIEW_CHARS), match: '', keyText: text };
  }
  const snippet = styleSnippet_(text, issue.start, issue.end);
  const item = { ref: ref, before: snippet.before, match: snippet.match, after: snippet.after, keyText: text };
  if (issue.kind === 'repetition') {
    item.match = text.slice(issue.first.start, issue.first.end);
    item.middle = text.slice(issue.first.end, issue.second.start);
    item.match2 = text.slice(issue.second.start, issue.second.end);
  }
  return item;
}

function checkEditorial() {
  const entries = styleContext_().filter(function (entry) { return entry.role !== 'skip'; });
  const rules = readEditorialRules_() || getDefaultEditorialRules();
  const groups = checkGroups_(EDIT_KINDS, { info: EDIT_INFO_KINDS, hide: ignoreFilter_('editorial') });
  const terms = editTerms_(entries.map(function (entry) { return entry.paragraph.text; }));
  const long = [];
  let sentences = 0;
  entries.forEach(function (entry) {
    const text = entry.paragraph.text;
    sentences += styleSentences_(styleMask_(text)).length;
    editorialIssues_(text, rules, terms).forEach(function (issue) {
      if (issue.kind === 'longSentence') long.push({ entry: entry, text: text, issue: issue });
      else groups.add(issue.kind, editorialItem_(entry, text, issue));
    });
  });
  long.sort(function (a, b) { return b.issue.words - a.issue.words; })
    .forEach(function (found) { groups.add('longSentence', editorialItem_(found.entry, found.text, found.issue)); });
  return { stats: { paragraphs: entries.length, sentences: sentences }, groups: groups.list() };
}

function normalizeEditorialRules_(input) {
  const source = input || {};
  const longFrom = positiveInt_(source.longFrom);
  return {
    colloquial: flagDefaultTrue_(source.colloquial),
    longSentences: flagDefaultTrue_(source.longSentences),
    repetitions: flagDefaultTrue_(source.repetitions),
    longFrom: longFrom ? Math.min(EDIT_LONG_MAX, Math.max(EDIT_LONG_MIN, longFrom)) : EDIT_LONG_DEFAULT,
  };
}

function getDefaultEditorialRules() {
  return normalizeEditorialRules_({});
}

function readEditorialRules_() {
  return readRulesProp_(EDIT_RULES_PROP, normalizeEditorialRules_);
}

function getEditorialRules() {
  const saved = readEditorialRules_();
  return { rules: saved || getDefaultEditorialRules(), isDefault: !saved };
}

function saveEditorialRules(input) {
  return writeRulesProp_(EDIT_RULES_PROP, normalizeEditorialRules_(input), getDefaultEditorialRules());
}
