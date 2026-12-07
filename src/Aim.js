const AIM_KINDS = ['missing', 'partial', 'indirect', 'extra'];
const AIM_INFO_KINDS = { missing: true, partial: true, indirect: true, extra: true };
const AIM_ITEM_KINDS = ['main', 'specific', 'hypothesis', 'question'];
const AIM_STATUSES = ['answered', 'partial', 'indirect', 'missing'];
const AIM_TITLE_STATUSES = ['consistent', 'differs', 'none'];
const AIM_CACHE_PROP = 'aimCheck';
const AIM_CACHE_COUNT_PROP = 'aimCheck.count';
const AIM_CACHE_CHUNK_CHARS = 4000;
const AIM_CACHE_MAX_CHUNKS = 24;
const AIM_MAX_SECTION_CHARS = 40000;
const AIM_MAX_TITLE_CHARS = 300;
const AIM_MIN_FRAGMENT_CHARS = 20;
const AIM_MAX_ANSWERS = 3;
const AIM_LANGUAGES = { pl: 'Polish', en: 'English' };

const AIM_PROMPT = [
  'You compare the aims of a thesis with its conclusions. You never write, rewrite or suggest thesis text.',
  'Input: TITLE PAGE (may be empty), AIMS (the introduction and aim sections), CONCLUSIONS.',
  '1. From AIMS list every stated aim, research question and hypothesis. quote: copy it exactly, character for character,',
  '   as one sentence or clause of at most 40 words; never paraphrase, never join separate sentences, never use an ellipsis.',
  '   kind: main (the main aim), specific (a specific or partial aim), hypothesis, question.',
  '   Skip the description of the thesis structure and the background of the topic.',
  '2. For each one, answers: exact quotes of the CONCLUSIONS sentences that respond to it (at most 3).',
  '   status: answered (the conclusions clearly answer it; for a hypothesis they clearly say whether it was confirmed),',
  '   partial (only a part of it is answered), indirect (a hypothesis the conclusions discuss without saying whether',
  '   it was confirmed), missing (the conclusions do not address it).',
  '3. gap: for partial, indirect and missing, one short sentence in {language} naming what is not answered.',
  '   Do not tell the author what to write and do not propose wording. Empty for answered.',
  '4. extra: conclusions (exact quotes) that clearly relate to none of the aims, with a short note in {language} why.',
  '5. title: if TITLE PAGE contains the thesis title, status consistent or differs and a one-sentence note in {language}',
  '   comparing the scope of the title with the main aim. Without a title: status none and an empty note.',
  'If AIMS state no aim, question or hypothesis, return an empty aims list.',
].join('\n');

const AIM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    aims: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          kind: { type: 'STRING', enum: AIM_ITEM_KINDS },
          quote: { type: 'STRING' },
          status: { type: 'STRING', enum: AIM_STATUSES },
          answers: { type: 'ARRAY', items: { type: 'STRING' } },
          gap: { type: 'STRING' },
        },
        required: ['kind', 'quote', 'status', 'answers', 'gap'],
      },
    },
    extra: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { quote: { type: 'STRING' }, note: { type: 'STRING' } }, required: ['quote', 'note'] },
    },
    title: {
      type: 'OBJECT',
      properties: { status: { type: 'STRING', enum: AIM_TITLE_STATUSES }, note: { type: 'STRING' } },
      required: ['status', 'note'],
    },
  },
  required: ['aims', 'extra', 'title'],
};

function checkAim() {
  const ctx = aimContext_();
  const disabled = !aiEnabled_() ? 'ai' : !aiThesisSetting_() ? 'thesis' : '';
  const out = aimResult_(ctx, disabled ? null : readAimCache_(), ignoreFilter_('aim'));
  out.disabled = disabled;
  return out;
}

function runAimCheck() {
  requireThesisAi_();
  const ctx = aimContext_();
  if (!ctx.aim || !ctx.conclusions) throw userError_('aim.err.sections');
  const language = AIM_LANGUAGES[uiLanguage_()] || AIM_LANGUAGES.en;
  const result = geminiGenerate_({
    systemInstruction: { parts: [{ text: AIM_PROMPT.replace(/\{language\}/g, language) }] },
    contents: [{ role: 'user', parts: [{ text: aimRequestText_(ctx) }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: AIM_SCHEMA },
  }, { feature: 'aim', thinking: 'LOW', requestTimeoutS: 90, budgetMs: 180000 });
  let parsed;
  try {
    parsed = JSON.parse(result.text);
  } catch (e) {
    console.warn('Odpowiedz Gemini dla celu i wnioskow nie jest JSON: ' + e.message);
    throw userError_('aim.err.failed');
  }
  const cache = { hash: aimHash_(ctx), at: Date.now(), model: result.model, data: normalizeAimData_(parsed) };
  writeAimCache_(cache);
  const out = aimResult_(ctx, cache, ignoreFilter_('aim'));
  out.disabled = '';
  return out;
}

function aimContext_() {
  const all = [];
  collectParagraphs_(DocumentApp.getActiveDocument().getBody(), [], false, all);
  const paragraphs = all.filter(function (entry) { return !entry.inTable; });
  paragraphs.forEach(function (entry) {
    entry.heading = String(entry.element.getHeading());
    entry.text = entry.element.getText();
    delete entry.element;
  });
  return aimSections_(paragraphs, {
    intro: parseSections_(t_('aim.names.intro'))[0],
    aim: parseSections_(t_('aim.names.aim'))[0],
    conclusions: parseSections_(t_('aim.names.conclusions'))[0],
    chapter: parseSections_(t_('aim.names.chapter'))[0],
    cover: parseSections_(t_('aim.names.cover'))[0],
  });
}

function aimStartsWith_(text, names) {
  const normalized = normalizeTitle_(text);
  return names.some(function (name) {
    return normalized.indexOf(name) === 0 && !/[\p{L}\p{N}]/u.test(normalized.charAt(name.length));
  });
}

function aimTitle_(paragraphs, cover) {
  const styled = paragraphs.filter(function (entry) { return entry.heading === 'TITLE' && entry.text.trim(); });
  const lines = (styled.length ? styled : paragraphs)
    .map(function (entry) { return entry.text.replace(/\s+/g, ' ').trim(); })
    .filter(function (line) { return line && (styled.length || !aimStartsWith_(line, cover)); });
  const longest = lines.reduce(function (best, line) { return line.length > best.length ? line : best; }, '');
  return longest.slice(0, AIM_MAX_TITLE_CHARS);
}

function aimSections_(paragraphs, names) {
  const headings = [];
  paragraphs.forEach(function (entry, position) {
    const level = headingLevel_(entry.heading);
    if (level && entry.text.trim()) headings.push({ level: level, text: entry.text.trim(), position: position });
  });
  const chapterTitle = function (heading) {
    return matchesSection_(heading.text, names.chapter) || !!headingNumber_(heading.text);
  };
  const chapterLike = function (heading, parent) {
    return matchesSection_(heading.text, names.chapter) || (!!headingNumber_(heading.text) && !headingNumber_(parent.text));
  };
  const inChapter = function (index) {
    let level = headings[index].level;
    for (let i = index - 1; i >= 0 && level > 1; i--) {
      if (headings[i].level >= level) continue;
      if (chapterTitle(headings[i])) return true;
      level = headings[i].level;
    }
    return false;
  };
  const topParts = function (list, firstOnly) {
    const matched = headings.filter(function (heading, index) { return matchesSection_(heading.text, list) && !inChapter(index); });
    const top = Math.min.apply(null, matched.map(function (heading) { return heading.level; }));
    const shallow = matched.filter(function (heading) { return heading.level === top; });
    return firstOnly ? shallow.slice(0, 1) : shallow;
  };
  const section = function (matched) {
    if (!matched.length) return null;
    const taken = {};
    const parts = [];
    matched.forEach(function (heading) {
      const index = headings.indexOf(heading);
      const next = headings.slice(index + 1).filter(function (h) { return h.level <= heading.level || chapterLike(h, heading); })[0];
      const end = next ? next.position : paragraphs.length;
      for (let i = heading.position + 1; i < end; i++) {
        const entry = paragraphs[i];
        if (taken[i] || headingLevel_(entry.heading) || !entry.text.trim()) continue;
        taken[i] = true;
        parts.push(entry);
      }
    });
    if (!parts.length) return null;
    parts.sort(function (a, b) { return paragraphs.indexOf(a) - paragraphs.indexOf(b); });
    return {
      names: matched.map(function (heading) { return heading.text; }),
      paragraphs: parts,
      words: parts.reduce(function (sum, entry) { return sum + countWords_(entry.text); }, 0),
    };
  };
  const intro = topParts(names.intro, true);
  const first = headings.length ? headings[0].position : paragraphs.length;
  return {
    title: aimTitle_(paragraphs.slice(0, first), names.cover),
    aim: section(headings.filter(function (heading) {
      return intro.indexOf(heading) >= 0 || matchesSection_(heading.text, names.aim);
    })),
    conclusions: section(topParts(names.conclusions, false)),
  };
}

function aimSectionText_(part) {
  return part.paragraphs.map(function (entry) { return entry.text.trim(); }).join('\n\n').slice(0, AIM_MAX_SECTION_CHARS);
}

function aimRequestText_(ctx) {
  return [
    'TITLE PAGE:\n' + (ctx.title || ''),
    'AIMS:\n' + aimSectionText_(ctx.aim),
    'CONCLUSIONS:\n' + aimSectionText_(ctx.conclusions),
  ].join('\n\n');
}

function aimHash_(ctx) {
  return ignoreHash_([ctx.title || '', ctx.aim ? aimSectionText_(ctx.aim) : '', ctx.conclusions ? aimSectionText_(ctx.conclusions) : '']
    .map(ignoreNorm_).join('\u0001'));
}

function normalizeAimData_(parsed) {
  const text = function (value) { return String(value === undefined || value === null ? '' : value).trim(); };
  const aims = (parsed.aims || []).map(function (item) {
    return {
      kind: AIM_ITEM_KINDS.indexOf(item.kind) >= 0 ? item.kind : 'specific',
      quote: text(item.quote),
      status: AIM_STATUSES.indexOf(item.status) >= 0 ? item.status : 'missing',
      answers: (item.answers || []).map(text).filter(Boolean).slice(0, AIM_MAX_ANSWERS),
      gap: text(item.gap),
    };
  }).filter(function (item) { return item.quote; });
  const extra = (parsed.extra || []).map(function (item) { return { quote: text(item.quote), note: text(item.note) }; })
    .filter(function (item) { return item.quote; });
  const title = parsed.title || {};
  return {
    aims: aims,
    extra: extra,
    title: { status: AIM_TITLE_STATUSES.indexOf(title.status) >= 0 ? title.status : 'none', note: text(title.note) },
  };
}

function aimNormChar_(ch) {
  if (/[„”“«»"]/.test(ch)) return '"';
  if (/[‘’‚']/.test(ch)) return "'";
  if (/[‐-―−]/.test(ch)) return '-';
  if (/\s/.test(ch)) return ' ';
  return ch.toLowerCase();
}

function aimNormalized_(text) {
  let out = '';
  const map = [];
  for (let i = 0; i < text.length; i++) {
    const ch = aimNormChar_(text.charAt(i));
    if (ch === ' ' && (!out.length || out.charAt(out.length - 1) === ' ')) continue;
    out += ch;
    map.push(i);
  }
  return { text: out, map: map };
}

function aimQuoteFragment_(quote) {
  const pieces = String(quote || '').split(/…|\.\.\./)
    .map(function (piece) { return aimNormalized_(piece).text.replace(/^[\s"'.,;:]+|[\s"'.,;:]+$/g, ''); })
    .filter(Boolean);
  if (!pieces.length) return '';
  if (pieces.length === 1) return pieces[0];
  const longest = pieces.slice().sort(function (a, b) { return b.length - a.length; })[0];
  return longest.length >= AIM_MIN_FRAGMENT_CHARS ? longest : '';
}

function locateAimQuote_(paragraphs, quote) {
  const fragment = aimQuoteFragment_(quote);
  if (!fragment) return null;
  const wordChar = /[\p{L}\p{N}]/u;
  const bounded = function (text, at) {
    return !(at > 0 && wordChar.test(fragment.charAt(0)) && wordChar.test(text.charAt(at - 1)))
      && !(wordChar.test(fragment.charAt(fragment.length - 1)) && wordChar.test(text.charAt(at + fragment.length)));
  };
  for (let i = 0; i < paragraphs.length; i++) {
    const norm = aimNormalized_(paragraphs[i].text);
    let at = norm.text.indexOf(fragment);
    while (at >= 0 && !bounded(norm.text, at)) at = norm.text.indexOf(fragment, at + 1);
    if (at < 0) continue;
    const start = norm.map[at];
    const end = norm.map[at + fragment.length - 1] + 1;
    return { entry: paragraphs[i], start: start, end: end, text: paragraphs[i].text.slice(start, end) };
  }
  return null;
}

function aimRef_(found) {
  return { location: found.entry.location, start: found.start, offset: 0, context: found.text, fingerprint: found.text };
}

function aimResult_(ctx, cache, hide) {
  const describe = function (part) {
    return part ? { names: part.names, words: part.words } : null;
  };
  const out = {
    aim: describe(ctx.aim),
    conclusions: describe(ctx.conclusions),
    hasTitle: !!ctx.title,
    title: ctx.title || '',
    words: (ctx.aim ? ctx.aim.words : 0) + (ctx.conclusions ? ctx.conclusions.words : 0) + countWords_(ctx.title || ''),
    result: null,
    groups: [],
  };
  if (!cache) return out;
  const groups = checkGroups_(AIM_KINDS, { info: AIM_INFO_KINDS, hide: hide });
  const aimParagraphs = ctx.aim ? ctx.aim.paragraphs : [];
  const conclusionParagraphs = ctx.conclusions ? ctx.conclusions.paragraphs : [];
  const answered = [];
  let unverified = 0;
  let verified = 0;
  const answersOf = function (item) {
    return item.answers.map(function (answer) {
      const found = locateAimQuote_(conclusionParagraphs, answer);
      if (!found) unverified++;
      return found ? { text: found.text, ref: aimRef_(found) } : null;
    }).filter(Boolean);
  };
  cache.data.aims.forEach(function (item) {
    const found = locateAimQuote_(aimParagraphs, item.quote);
    if (!found) {
      unverified++;
      return;
    }
    verified++;
    const entry = {
      ref: aimRef_(found),
      showable: true,
      preview: found.text,
      keyText: found.text,
      label: t_('aim.label.' + item.kind),
      gap: item.status === 'answered' ? '' : item.gap,
      answers: answersOf(item),
    };
    if (item.status === 'answered') {
      delete entry.keyText;
      answered.push(entry);
      return;
    }
    const kind = item.status === 'indirect' && item.kind !== 'hypothesis' ? 'partial' : item.status;
    groups.add(kind, entry);
  });
  cache.data.extra.forEach(function (item) {
    const found = locateAimQuote_(conclusionParagraphs, item.quote);
    if (!found) {
      unverified++;
      return;
    }
    groups.add('extra', { ref: aimRef_(found), showable: true, preview: found.text, keyText: found.text, label: '', gap: item.note, answers: [] });
  });
  out.groups = groups.list();
  out.result = {
    at: cache.at,
    model: cache.model,
    stale: cache.hash !== aimHash_(ctx),
    found: cache.data.aims.length,
    noAims: !cache.data.aims.length,
    verified: verified,
    unverified: unverified,
    title: ctx.title ? cache.data.title : { status: 'none', note: '' },
    answered: answered,
  };
  return out;
}

function readAimCache_() {
  const props = docProps_().getProperties();
  const count = Number(props[AIM_CACHE_COUNT_PROP]);
  if (!(count > 0 && count <= AIM_CACHE_MAX_CHUNKS)) return null;
  let raw = '';
  for (let i = 0; i < count; i++) {
    const chunk = props[AIM_CACHE_PROP + '.' + i];
    if (chunk === undefined) return null;
    raw += chunk;
  }
  try {
    const cache = JSON.parse(raw);
    return cache && cache.data && cache.data.aims ? cache : null;
  } catch (e) {
    console.warn('Niepoprawny zapis wyniku celu i wnioskow: ' + e.message);
    return null;
  }
}

function writeAimCache_(cache) {
  const raw = JSON.stringify(cache);
  const chunks = [];
  for (let i = 0; i < raw.length; i += AIM_CACHE_CHUNK_CHARS) chunks.push(raw.slice(i, i + AIM_CACHE_CHUNK_CHARS));
  if (chunks.length > AIM_CACHE_MAX_CHUNKS) throw userError_('aim.err.tooLarge');
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(IGNORE_LOCK_MS)) throw userError_('aim.err.busy');
  try {
    const props = docProps_();
    const existing = props.getKeys();
    props.deleteProperty(AIM_CACHE_COUNT_PROP);
    for (let i = chunks.length; i < AIM_CACHE_MAX_CHUNKS; i++) {
      const key = AIM_CACHE_PROP + '.' + i;
      if (existing.indexOf(key) >= 0) props.deleteProperty(key);
    }
    const values = {};
    chunks.forEach(function (chunk, i) { values[AIM_CACHE_PROP + '.' + i] = chunk; });
    values[AIM_CACHE_COUNT_PROP] = String(chunks.length);
    props.setProperties(values);
  } finally {
    lock.releaseLock();
  }
}
