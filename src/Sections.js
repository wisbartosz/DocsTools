const SECTION_NAMES = [
  ['abstract', /^(?:streszczenie|abstrakt)(?: pracy| w jezyku polskim)?$/],
  ['abstract-en', /^(?:abstract|summary)$/],
  ['front', /^(?:podziekowania|acknowledgements?|slowa kluczowe|keywords)$/],
  ['toc', /^(?:spis tresci|contents|table of contents)$/],
  ['abbreviations', /^(?:(?:wykaz|spis)(?: \S+)? (?:skrot|oznaczen|symboli|akronim)|abbreviations)/],
  ['lists', /^(?:(?:spis|wykaz) (?:tabel|rycin|rysunk|wykres|ilustracji)|list of (?:tables|figures))/],
  ['declaration', /^(?:oswiadczeni|declaration)|(?:^| )declaration(?: |$)/],
  ['intro', /^(?:wstep|wprowadzenie|introduction)(?:$|[ :.,(-]|\u2013)/],
  ['conclusion', /^(?:zakonczenie|podsumowanie|wnioski|conclusions?|summary and conclusions)(?:$|[ :.,(-]|\u2013)/],
  ['appendix', /^(?:aneks|aneksy|zalacznik\S*|appendix|appendices)(?:$|[ :.\d])|^(?:spis|wykaz) zalacznikow/],
  ['bibliography', /^(?:\S+ )?(?:bibliografi[ae]|pismiennictwo|netografia)\b|^(?:references|bibliography|list of references)$|^(?:\S+ )?literatura\b|^zrodla\b|^(?:akty prawne|orzecznictwo)\b|^(?:wykaz|spis)(?: \S+)? (?:literatury|pismiennictwa|bibliografii|zrodel|publikacji|aktow prawnych|orzecznictwa|netografii)/],
];
const SECTION_SURE_BIBLIOGRAPHY = /^(?:(?:\S+ )?(?:bibliografi[ae]|pismiennictwo|netografia)(?: (?:i|oraz) \S+(?: \S+)?| cytowane| wykorzystane| przedmiotu)?|references|bibliography|list of references|(?:\S+ )?literatura(?: (?:cytowana|wykorzystana|zwarta|zrodlowa|uzupelniajaca|podstawowa|i netografia|i zrodla))?|zrodla(?: (?:internetowe|archiwalne|drukowane|wydane|niepublikowane|rekopismienne))?|akty prawne|orzecznictwo|(?:wykaz|spis)(?: \S+)? (?:literatury|pismiennictwa|bibliografii|zrodel|aktow prawnych|orzecznictwa|netografii)(?: \S+)?)$/;
const SECTION_STRONG_BIBLIOGRAPHY = /^(?:(?:\S+ )?(?:bibliografi[ae]|pismiennictwo)(?: (?:i|oraz) \S+(?: \S+)?| cytowane| wykorzystane| przedmiotu)?|references|bibliography|list of references|(?:wykaz|spis)(?: \S+)? (?:literatury|pismiennictwa|bibliografii)(?: \S+)?)$/;
const SECTION_CORE_BIBLIOGRAPHY =/^(?:\S+ )?(?:bibliografi[ae]|pismiennictwo|literatura)\b|^(?:references|bibliography|list of references)$|^(?:wykaz|spis)(?: \S+)? (?:literatury|pismiennictwa|bibliografii)/;
const SECTION_TEXT_EXACT = /^(?:wstep|wprowadzenie|introduction|zakonczenie|podsumowanie|wnioski|conclusions?|summary and conclusions)(?:$| ?[:.,(-]| ?\u2013| i | and | koncowe$| pracy$)/;
const SECTION_TEXT_ROLES = { intro: true, body: true, conclusion: true, abstract: true };
const SECTION_DECLARATION_EXACT = /^(?:oswiadczeni[ae](?: autora)?|(?:author's )?declaration)$/;
const SECTION_OWN_INSIDE = { lists: true, bibliography: true, appendix: true };
const SECTION_ENTRY_MARK = /\b(?:1[5-9]|20)\d\d[a-z]?\b|https?:\/\/|www\.|\bsygn\.|\bDz\. ?U(?:rz)?\./;
const SECTION_ENTRY_AUTHOR = /^\s*(?:\[?\d{1,3}[.)\]]\s*)?(?:(?:van|von|de|der|den|di|da|du|le|la) )*(?:Mc|Mac(?=\p{Lu}))?(?:\p{Lu}[\p{Ll}'\u2019-]+(?:[- ]\p{Lu}[\p{Ll}'\u2019-]+)?,? (?:\p{Lu}\.\s?){1,3}|\p{Lu}[\p{Ll}'\u2019-]+ \p{Lu}{1,3},|(?:\p{Lu}\.\s?){1,3}\p{Lu}[\p{Ll}'\u2019-]+,|\p{Lu}[\p{Ll}'\u2019-]+,? \p{Lu}[\p{Ll}'\u2019-]+,|\p{Lu}{2,}[\p{Lu}\d-]*(?:[,.]| \())/u;
const SECTION_ENTRY_LEGAL = /^\s*(?:\[?\d{1,3}[.)\]]\s*)?(?:ustawa|rozporz\u0105dzenie|dyrektywa|wyrok|uchwa\u0142a|postanowienie|konstytucja|obwieszczenie|decyzja|kodeks|traktat|konwencja|regulation|directive)\b/i;
const SECTION_ENTRY_LEGAL_REF = /\bDz\. ?U|\bM\. ?P\.|\bOJ\b|\bsygn\.|\bpoz\.|\b[IVX]{1,4} [A-Z][A-Za-z]{0,4} \d+\/\d+/;
const SECTION_ENTRY_URL = /^\s*(?:\[?\d{1,3}[.)\]]\s*)?(?:https?:\/\/|www\.)|(?:https?:\/\/|www\.)\S+.*(?:dost\u0119p|accessed|retrieved|online)/i;
const SECTION_ENTRY_NARRATIVE = /\((?:1[5-9]|20)\d\d[a-z]?\)\s+\p{Ll}{4,}|(?:^|\s)\u017ce(?=\s|$)/u;
const SECTION_APPENDIX_EXACT = /^(?:aneks|aneksy|zalacznik|zalaczniki|appendix|appendices)(?:$|[:.]| (?:nr )?\d| [a-z](?:$|[.:]| [\u2013-] )| \S+$)/;

function sectionTitle_(text) {
  return styleTitle_(String(text || '').replace(/\u2019/g, "'")).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0142/g, 'l')
    .replace(/^[ivxlc]+\.\s+/, '');
}

function sectionNumbered_(text) {
  return styleChapter_(text) || /^\s*[IVXLC]+\.\s/.test(String(text || ''));
}

function sectionNameRole_(text) {
  const title = sectionTitle_(text);
  for (let i = 0; i < SECTION_NAMES.length; i++) {
    if (SECTION_NAMES[i][1].test(title)) return SECTION_NAMES[i][0];
  }
  return null;
}

function sectionEntryLine_(text) {
  const line = String(text || '').trim();
  if (line.length > 400 || !SECTION_ENTRY_MARK.test(line) || SECTION_ENTRY_NARRATIVE.test(line)) return false;
  return SECTION_ENTRY_AUTHOR.test(line) || (SECTION_ENTRY_LEGAL.test(line) && SECTION_ENTRY_LEGAL_REF.test(line)) ||
    SECTION_ENTRY_URL.test(line) || /, sygn\./.test(line);
}

function sectionLabelLine_(text) {
  const line = String(text || '').trim();
  return line.split(/\s+/).length <= 3 && !SECTION_ENTRY_MARK.test(line) && (/:$/.test(line) || sectionNameRole_(line) === 'bibliography');
}

function sectionLines_(items, from, to) {
  return items.slice(from, to).filter(function (item) { return !item.level && item.text.trim(); });
}

function sectionLooksLikeEntries_(items, from, to, half) {
  const lines = sectionLines_(items, from, to);
  let total = 0;
  let entries = 0;
  for (let i = 0; i < lines.length; i++) {
    if (sectionLabelLine_(lines[i].text)) {
      if (total && !entries && SECTION_STRONG_BIBLIOGRAPHY.test(sectionTitle_(lines[i].text))) break;
      continue;
    }
    total++;
    if (sectionEntryLine_(lines[i].text)) entries++;
  }
  if (!total) return false;
  return half ? entries * 2 >= total : entries * 5 >= total * 4;
}

function sectionRoles_(items) {
  const headings = [];
  items.forEach(function (item, index) {
    if (item.level && !item.inTable && item.text.trim()) headings.push(index);
  });
  if (!headings.length) return items.map(function () { return 'body'; });
  const top = Math.min.apply(null, headings.map(function (i) { return items[i].level; }));
  const own = headings.map(function (index) {
    const item = items[index];
    const title = sectionTitle_(item.text);
    const numbered = sectionNumbered_(item.text);
    let role = sectionNameRole_(item.text);
    if ((role === 'intro' || role === 'conclusion') && item.level === top && numbered && !SECTION_TEXT_EXACT.test(title)) role = null;
    if (role === 'declaration' && !(SECTION_DECLARATION_EXACT.test(title) ? !numbered || item.level === top : !numbered && item.level === top)) role = null;
    if (role === 'bibliography') {
      const end = sectionHeadingEnd_(items, index);
      const strong = SECTION_STRONG_BIBLIOGRAPHY.test(title) && !(numbered && / (?:i|oraz) /.test(title));
      const sure = SECTION_SURE_BIBLIOGRAPHY.test(title);
      const emptySure = !numbered && sure && !sectionLines_(items, index + 1, end).length;
      if (!strong && !emptySure && !sectionLooksLikeEntries_(items, index + 1, end, (sure || SECTION_CORE_BIBLIOGRAPHY.test(title)) && item.level === top)) role = null;
    }
    if (role === 'appendix' && (numbered || item.level !== top) && !SECTION_APPENDIX_EXACT.test(title)) role = null;
    return role;
  });
  let stack = [];
  const headingRoles = headings.map(function (index, h) {
    const item = items[index];
    const parents = stack.filter(function (entry) { return entry.level < item.level; });
    const parent = parents.length ? parents[parents.length - 1].role : null;
    let role = own[h];
    if (parent && !SECTION_TEXT_ROLES[parent]) {
      if (!SECTION_OWN_INSIDE[role]) role = parent;
    } else if (!role && parent && parent !== 'body' && !sectionNumbered_(item.text)) {
      role = parent;
    }
    role = role || 'body';
    stack = parents.concat({ level: item.level, role: role });
    return role;
  });
  const out = [];
  let current = 'body';
  let h = 0;
  items.forEach(function (item, index) {
    if (h < headings.length && headings[h] === index) {
      current = headingRoles[h];
      h++;
    }
    out.push(current);
  });
  return out;
}

function sectionBibliographyStart_(items, roles) {
  const starts = [];
  let stack = [];
  items.forEach(function (item, index) {
    if (!item.level || item.inTable || !item.text.trim()) return;
    const parents = stack.filter(function (entry) { return entry.level < item.level; });
    const parent = parents.length ? parents[parents.length - 1].role : null;
    if (roles[index] === 'bibliography' && parent !== 'bibliography') starts.push(index);
    stack = parents.concat({ level: item.level, role: roles[index] });
  });
  if (!starts.length) return -1;
  const top = Math.min.apply(null, starts.map(function (i) { return items[i].level; }));
  const shallow = starts.filter(function (i) { return items[i].level === top; });
  const core = shallow.filter(function (i) { return SECTION_CORE_BIBLIOGRAPHY.test(sectionTitle_(items[i].text)); });
  const strong = core.filter(function (i) { return SECTION_STRONG_BIBLIOGRAPHY.test(sectionTitle_(items[i].text)); });
  const groups = [strong, core, shallow];
  for (let g = 0; g < groups.length; g++) {
    const filled = sectionLongestList_(items, groups[g]);
    if (filled >= 0) return filled;
  }
  return strong.length ? strong[0] : core.length ? core[0] : shallow[0];
}

function sectionLongestList_(items, candidates) {
  let best = -1;
  let bestCount = 0;
  candidates.forEach(function (i) {
    const end = sectionHeadingEnd_(items, i);
    const count = sectionLooksLikeEntries_(items, i + 1, end) ? sectionLines_(items, i + 1, end).length : 0;
    if (count > bestCount) {
      best = i;
      bestCount = count;
    }
  });
  return best;
}

function sectionHeadingEnd_(items, index) {
  for (let i = index + 1; i < items.length; i++) {
    if (items[i].level && !items[i].inTable && items[i].text.trim() && items[i].level <= items[index].level) return i;
  }
  return items.length;
}

function sectionItems_(paragraphs) {
  return paragraphs.map(function (p) {
    return { level: p.type && p.type !== 'paragraph' ? 0 : headingLevel_(p.heading), text: p.text || '', inTable: !!p.inTable };
  });
}

function documentSectionRoles_(paragraphs) {
  return sectionRoles_(sectionItems_(paragraphs));
}

function sectionBibliographyHeading_(paragraphs, roles, headingsOnly) {
  const items = sectionItems_(paragraphs);
  const start = sectionBibliographyStart_(items, roles);
  if (start >= 0 || headingsOnly) return start;
  let plain = -1;
  let core = -1;
  items.forEach(function (item, index) {
    if (item.level || item.inTable || item.text.trim().length > 60 || sectionNameRole_(item.text) !== 'bibliography') return;
    const title = sectionTitle_(item.text);
    const sure = SECTION_SURE_BIBLIOGRAPHY.test(title);
    if (!sure && !sectionLooksLikeEntries_(items, index + 1, Math.min(items.length, index + 11))) return;
    plain = index;
    if (SECTION_CORE_BIBLIOGRAPHY.test(title)) core = index;
  });
  return core >= 0 ? core : plain;
}
