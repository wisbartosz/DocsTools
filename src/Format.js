const FORMAT_RULES_PROP = 'formatRules';
const PT_PER_CM = 72 / 2.54;
const FORMAT_A4 = { width: 595.28, height: 841.89 };
const FORMAT_KINDS = ['page', 'margins', 'font', 'size', 'color', 'lineSpacing', 'alignment', 'indent',
  'heading1', 'heading2', 'headingPeriod', 'chapterPage', 'caption'];
const FORMAT_DOCUMENT_KINDS = { page: true, margins: true };
const FORMAT_SIDES = ['top', 'right', 'bottom', 'left'];
const FORMAT_ALIGNMENTS = ['', 'JUSTIFY', 'LEFT'];
const FORMAT_BACK_MATTER = /bibliograf|pi.miennictw|literatur|netografi|references|spis (rycin|tabel|rysunk)|aneks|za..cznik|appendix/i;
const FORMAT_CONTENT_CHAPTER = /(^|\s)(przegl.d\S*|analiz[ay]|om.wieni\S*)( \S+)? literatur|(^|\s)w (.wietle )?literatur/i;
const FORMAT_DEFAULT_RULES = {
  font: 'Calibri',
  size: 12,
  black: true,
  lineSpacing: 1.15,
  alignment: 'JUSTIFY',
  indent: 1.25,
  a4: true,
  margins: { top: 2.5, right: 2.5, bottom: 2.5, left: 3.5 },
  heading1: { size: 14, bold: true, uppercase: true },
  heading2: { size: 13, bold: true },
  captionSize: 10,
  noHeadingPeriod: true,
  chapterNewPage: true,
};

function getFormatRules() {
  const saved = readFormatRules_();
  return { rules: saved || defaultFormatRules_(), isDefault: !saved, skipTitlePage: skipTitlePage_() };
}

function getDefaultFormatRules() {
  return defaultFormatRules_();
}

function defaultFormatRules_() {
  return normalizeFormatRules_(FORMAT_DEFAULT_RULES);
}

function currentFormatRules_() {
  return readFormatRules_() || defaultFormatRules_();
}

function saveFormatRules(input) {
  return writeRulesProp_(FORMAT_RULES_PROP, normalizeFormatRules_(input), defaultFormatRules_());
}

function readFormatRules_() {
  return readRulesProp_(FORMAT_RULES_PROP, normalizeFormatRules_);
}

function normalizeFormatRules_(input) {
  const source = input || {};
  const number = function (value) {
    const parsed = typeof value === 'number' ? value : parseFloat(String(value === undefined || value === null ? '' : value).replace(',', '.'));
    return isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) / 100 : null;
  };
  const margins = source.margins || {};
  const heading1 = source.heading1 || {};
  const heading2 = source.heading2 || {};
  return {
    font: String(source.font || '').trim(),
    size: number(source.size),
    black: !!source.black,
    lineSpacing: number(source.lineSpacing),
    alignment: FORMAT_ALIGNMENTS.indexOf(source.alignment) >= 0 ? source.alignment : '',
    indent: number(source.indent),
    a4: !!source.a4,
    margins: { top: number(margins.top), right: number(margins.right), bottom: number(margins.bottom), left: number(margins.left) },
    heading1: { size: number(heading1.size), bold: !!heading1.bold, uppercase: !!heading1.uppercase },
    heading2: { size: number(heading2.size), bold: !!heading2.bold },
    captionSize: number(source.captionSize),
    noHeadingPeriod: !!source.noHeadingPeriod,
    chapterNewPage: !!source.chapterNewPage,
  };
}

function checkFormatting() {
  const rules = currentFormatRules_();
  const ctx = formatContext_();
  const groups = checkGroups_(FORMAT_KINDS);
  let uppercase = false;
  const add = function (issue, entry) {
    if (issue.uppercase) uppercase = true;
    groups.add(issue.kind, function () { return describeFormatIssue_(issue, entry); });
  };
  documentFormatIssues_(rules, ctx).forEach(function (issue) { add(issue, null); });
  ctx.paragraphs.forEach(function (entry) {
    paragraphFormatIssues_(entry, rules, ctx).forEach(function (issue) { add(issue, entry); });
  });
  return {
    noHeadings: ctx.noHeadings,
    groups: groups.list(),
    styles: formatStyleChanges_(formatStyleValues_(ctx.styles), formatStyleTargets_(rules)),
    uppercase: uppercase,
  };
}

function showFormatIssue(ref) {
  const found = resolveElementPath_(ref.location);
  if (!found || found.isText) throw userError_('format.err.changed');
  const doc = DocumentApp.getActiveDocument();
  selectRange_(doc, function () { return doc.newRange().addElement(found.element); });
}

function fixFormatIssue(ref) {
  const rules = currentFormatRules_();
  const ctx = formatContext_();
  if (FORMAT_DOCUMENT_KINDS[ref.kind]) {
    applyDocumentFormatFix_(ref.kind, rules, ctx);
    return checkFormatting();
  }
  const entry = ctx.paragraphs.filter(function (candidate) { return candidate.key === ref.key; })[0];
  const valid = entry && entry.text.slice(0, FINGERPRINT_CHARS) === ref.fingerprint &&
    paragraphFormatIssues_(entry, rules, ctx).some(function (issue) { return issue.kind === ref.kind; });
  if (!valid) throw userError_('format.err.changed');
  applyParagraphFormatFix_(ref.kind, entry, rules, ctx);
  if (ref.keepCursor) keepCursorAt_(entry.element, 0);
  return checkFormatting();
}

function fixFormatKind(kind) {
  if (FORMAT_KINDS.indexOf(kind) < 0) throw userError_('format.err.changed');
  const rules = currentFormatRules_();
  const ctx = formatContext_();
  let fixed = 0;
  if (FORMAT_DOCUMENT_KINDS[kind]) {
    applyDocumentFormatFix_(kind, rules, ctx);
    fixed = 1;
  } else {
    ctx.paragraphs.slice().reverse().forEach(function (entry) {
      const matches = paragraphFormatIssues_(entry, rules, ctx).some(function (issue) { return issue.kind === kind; });
      if (!matches) return;
      applyParagraphFormatFix_(kind, entry, rules, ctx);
      fixed++;
    });
  }
  return { fixed: fixed, result: checkFormatting() };
}

function applyFormatAll(options) {
  const opts = options || {};
  const wanted = {};
  (opts.kinds || []).forEach(function (kind) {
    if (FORMAT_KINDS.indexOf(kind) >= 0) wanted[kind] = true;
  });
  const rules = currentFormatRules_();
  let ctx = formatContext_();
  const styles = opts.styles ? applyFormatStyles_(rules, ctx) : false;
  if (styles) ctx = formatContext_();
  let fixed = 0;
  documentFormatIssues_(rules, ctx).forEach(function (issue) {
    if (!wanted[issue.kind]) return;
    applyDocumentFormatFix_(issue.kind, rules, ctx);
    fixed++;
  });
  ctx.paragraphs.slice().reverse().forEach(function (entry) {
    const issues = paragraphFormatIssues_(entry, rules, ctx).filter(function (issue) { return wanted[issue.kind]; });
    issues.sort(function (a, b) { return (a.kind === 'chapterPage') - (b.kind === 'chapterPage'); });
    issues.forEach(function (issue) { applyParagraphFormatFix_(issue.kind, entry, rules, ctx); });
    fixed += issues.length;
  });
  return { fixed: fixed, styles: styles, result: checkFormatting() };
}

const FORMAT_STYLE_NAMES = ['NORMAL', 'HEADING1', 'HEADING2'];

function formatStyleTargets_(rules) {
  const levels = { HEADING1: rules.heading1, HEADING2: rules.heading2 };
  const targets = {};
  FORMAT_STYLE_NAMES.forEach(function (name) {
    const target = {};
    if (rules.font) target.font = rules.font;
    if (name === 'NORMAL') {
      if (rules.size) target.size = rules.size;
      if (rules.lineSpacing) target.lineSpacing = rules.lineSpacing;
      if (rules.black) target.color = '#000000';
    } else if (levels[name].size) {
      target.size = levels[name].size;
    }
    targets[name] = target;
  });
  return targets;
}

function formatStyleValues_(styles) {
  const values = {};
  FORMAT_STYLE_NAMES.forEach(function (name) { values[name] = formatStyleValue_(styles[name]); });
  return values;
}

function formatStyleValue_(style) {
  const A = DocumentApp.Attribute;
  const attributes = style || {};
  return {
    font: attributes[A.FONT_FAMILY] || null,
    size: attributes[A.FONT_SIZE] || null,
    lineSpacing: attributes[A.LINE_SPACING] || null,
    color: attributes[A.FOREGROUND_COLOR] || null,
  };
}

function formatStyleChanges_(current, targets) {
  const changes = [];
  FORMAT_STYLE_NAMES.forEach(function (name) {
    const style = current[name] || {};
    const target = targets[name];
    const parts = [];
    if (target.font && String(style.font || '').toLowerCase() !== target.font.toLowerCase()) {
      parts.push({ attr: 'font', from: style.font || null, to: target.font });
    }
    if (target.size && !(style.size && Math.abs(style.size - target.size) <= 0.1)) {
      parts.push({ attr: 'size', from: style.size || null, to: target.size });
    }
    if (target.lineSpacing && !(style.lineSpacing && Math.abs(style.lineSpacing - target.lineSpacing) <= 0.01)) {
      parts.push({ attr: 'lineSpacing', from: style.lineSpacing || null, to: target.lineSpacing });
    }
    if (target.color && style.color && !isBlack_(style.color)) parts.push({ attr: 'color', from: style.color, to: target.color });
    if (parts.length) changes.push({ style: name, parts: parts });
  });
  return changes;
}

function applyFormatStyles_(rules, ctx) {
  const changes = formatStyleChanges_(formatStyleValues_(ctx.styles), formatStyleTargets_(rules));
  if (!changes.length) return false;
  keepProtectedFormat_(changes, ctx);
  const attributes = formatStyleAttributes_();
  changes.forEach(function (change) {
    const values = {};
    change.parts.forEach(function (part) { values[attributes[part.attr]] = part.to; });
    ctx.body.setHeadingAttributes(DocumentApp.ParagraphHeading[change.style], values);
  });
  return true;
}

function formatStyleAttributes_() {
  const A = DocumentApp.Attribute;
  return { font: A.FONT_FAMILY, size: A.FONT_SIZE, lineSpacing: A.LINE_SPACING, color: A.FOREGROUND_COLOR };
}

function keepProtectedFormat_(changes, ctx) {
  const attrs = {};
  changes.forEach(function (change) {
    change.parts.forEach(function (part) { attrs[part.attr] = true; });
  });
  const checked = {};
  ctx.paragraphs.forEach(function (entry) {
    if (entry.isBody && !entry.inTable) checked[entry.key] = true;
  });
  const styles = {};
  const styleOf = function (heading) {
    if (!styles[heading]) {
      const own = ctx.styles[heading] || ctx.body.getHeadingAttributes(DocumentApp.ParagraphHeading[heading]);
      styles[heading] = formatStyleValue_(own);
    }
    return styles[heading];
  };
  const normal = styleOf('NORMAL');
  const all = [];
  collectParagraphs_(ctx.body, [], false, all);
  all.forEach(function (entry) {
    if (checked[entry.key]) return;
    const own = styleOf(String(entry.element.getHeading()));
    Object.keys(attrs).forEach(function (attr) {
      keepStyleValue_(entry.element, attr, own[attr] || normal[attr]);
    });
  });
}

function keepStyleValue_(element, attr, value) {
  if (!value) return;
  if (attr === 'lineSpacing') {
    if (element.getLineSpacing() === null) element.setLineSpacing(value);
    return;
  }
  const text = element.editAsText();
  const length = text.getText().length;
  if (!length) {
    const key = formatStyleAttributes_()[attr];
    const current = element.getAttributes()[key];
    if (current === null || current === undefined) {
      const attributes = {};
      attributes[key] = value;
      element.setAttributes(attributes);
    }
    return;
  }
  const starts = text.getTextAttributeIndices();
  const access = {
    font: [function (at) { return text.getFontFamily(at); }, function (from, to) { text.setFontFamily(from, to, value); }],
    size: [function (at) { return text.getFontSize(at); }, function (from, to) { text.setFontSize(from, to, value); }],
    color: [function (at) { return text.getForegroundColor(at); }, function (from, to) { text.setForegroundColor(from, to, value); }],
  }[attr];
  starts.forEach(function (start, i) {
    if (start >= length) return;
    const end = (i + 1 < starts.length ? starts[i + 1] : length) - 1;
    const current = access[0](start);
    if (end >= start && (current === null || current === undefined)) access[1](start, end);
  });
}

function formatContext_() {
  const body = DocumentApp.getActiveDocument().getBody();
  const styles = {};
  ['NORMAL', 'HEADING1', 'HEADING2'].forEach(function (name) {
    styles[name] = body.getHeadingAttributes(DocumentApp.ParagraphHeading[name]) || {};
  });
  const paragraphs = documentParagraphs_(body);
  let seenHeading = false;
  let backMatter = false;
  let listLevel = 0;
  paragraphs.forEach(function (entry) {
    if (entry.heading === 'HEADING1' && !entry.inTable) {
      seenHeading = true;
      backMatter = formatBackMatter_(entry.text);
    }
    const level = entry.inTable || !entry.text.trim() ? 0 : headingLevel_(entry.heading);
    if (level) {
      if (listLevel && level <= listLevel) listLevel = 0;
      if (FIG_LIST_HEADING.test(normalizeTitle_(entry.text))) listLevel = level;
    } else {
      entry.figureList = listLevel > 0;
    }
    entry.isBody = seenHeading;
    entry.backMatter = backMatter;
  });
  const noHeadings = !seenHeading;
  if (noHeadings) paragraphs.forEach(function (entry) { entry.isBody = true; });
  return { body: body, styles: styles, paragraphs: paragraphs, noHeadings: noHeadings };
}

function documentFormatIssues_(rules, ctx) {
  const issues = [];
  const body = ctx.body;
  if (rules.a4) {
    const width = body.getPageWidth();
    const height = body.getPageHeight();
    if (Math.abs(width - FORMAT_A4.width) > 2 || Math.abs(height - FORMAT_A4.height) > 2) {
      issues.push({ kind: 'page', detail: change_(cm_(width) + ' × ' + cm_(height) + ' cm', '21 × 29,7 cm') });
    }
  }
  const actual = { top: body.getMarginTop(), right: body.getMarginRight(), bottom: body.getMarginBottom(), left: body.getMarginLeft() };
  const wrong = FORMAT_SIDES.filter(function (side) {
    return rules.margins[side] && Math.abs(actual[side] / PT_PER_CM - rules.margins[side]) > 0.05;
  });
  if (wrong.length) {
    issues.push({
      kind: 'margins',
      detail: wrong.map(function (side) {
        return t_('format.rules.' + side) + ' ' + change_(cm_(actual[side]), number_(rules.margins[side]) + ' cm');
      }).join('; '),
    });
  }
  return issues;
}

function paragraphFormatIssues_(entry, rules, ctx) {
  if (!entry.text.trim() || entry.inTable) return [];
  const issues = [];
  const element = entry.element;
  const text = element.editAsText();
  if (entry.heading === 'HEADING1' || entry.heading === 'HEADING2') {
    const level = entry.heading === 'HEADING1' ? rules.heading1 : rules.heading2;
    const style = ctx.styles[entry.heading];
    const problems = [];
    if (rules.font) wrongValues_(fontsOf_(text, style), rules.font).forEach(function (font) { problems.push(change_(font, rules.font)); });
    if (level.size) wrongSizes_(sizesOf_(text, style), level.size).forEach(function (size) { problems.push(change_(number_(size) + ' pkt', number_(level.size) + ' pkt')); });
    if (level.bold && !isBold_(text, style)) problems.push(t_('format.notBold'));
    const lower = level.uppercase && entry.text !== entry.text.toLocaleUpperCase();
    if (lower) problems.push(t_('format.notUpper'));
    if (problems.length) issues.push({ kind: entry.heading === 'HEADING1' ? 'heading1' : 'heading2', detail: problems.join('; '), uppercase: !!lower });
    if (rules.noHeadingPeriod && headingEndsWithPeriod_(entry.text)) issues.push({ kind: 'headingPeriod', detail: '' });
    if (entry.heading === 'HEADING1' && rules.chapterNewPage && !startsOnNewPage_(entry, ctx)) issues.push({ kind: 'chapterPage', detail: '' });
    return issues;
  }
  if (entry.heading !== 'NORMAL' || entry.figureList) return issues;
  const style = ctx.styles.NORMAL;
  if (formatCaption_(entry.text)) {
    if (rules.captionSize) {
      wrongSizes_(sizesOf_(text, style), rules.captionSize).forEach(function (size) {
        issues.push({ kind: 'caption', detail: change_(number_(size) + ' pkt', number_(rules.captionSize) + ' pkt') });
      });
    }
    return issues.slice(0, 1);
  }
  if (!entry.isBody) return issues;
  if (rules.font) {
    const fonts = wrongValues_(fontsOf_(text, style), rules.font);
    if (fonts.length) issues.push({ kind: 'font', detail: change_(fonts.join(', '), rules.font) });
  }
  if (rules.size) {
    const sizes = wrongSizes_(sizesOf_(text, style), rules.size);
    if (sizes.length) issues.push({ kind: 'size', detail: change_(sizes.map(number_).join(', ') + ' pkt', number_(rules.size) + ' pkt') });
  }
  if (rules.black) {
    const colors = nonBlackColors_(text, style);
    if (colors.length) issues.push({ kind: 'color', detail: change_(colors.join(', '), t_('format.black')) });
  }
  if (rules.lineSpacing) {
    const spacing = paragraphValue_(element.getLineSpacing(), style, DocumentApp.Attribute.LINE_SPACING);
    if (spacing && Math.abs(spacing - rules.lineSpacing) > 0.01) {
      issues.push({ kind: 'lineSpacing', detail: change_(number_(spacing), number_(rules.lineSpacing)) });
    }
  }
  if (rules.alignment && !entry.isList) {
    const alignment = String(paragraphValue_(element.getAlignment(), style, DocumentApp.Attribute.HORIZONTAL_ALIGNMENT) || 'LEFT');
    if (alignment !== rules.alignment) {
      issues.push({ kind: 'alignment', detail: change_(t_('format.align.' + alignment), t_('format.align.' + rules.alignment)) });
    }
  }
  if (rules.indent && !entry.isList && !entry.backMatter) {
    const indent = firstLineIndentCm_(element, style);
    if (Math.abs(indent - rules.indent) > 0.05) {
      issues.push({ kind: 'indent', detail: change_(number_(indent) + ' cm', number_(rules.indent) + ' cm') });
    }
  }
  return issues;
}

function describeFormatIssue_(issue, entry) {
  if (!entry) return { ref: { kind: issue.kind }, showable: false, preview: t_('format.document'), detail: issue.detail };
  return {
    ref: { kind: issue.kind, key: entry.key, location: entry.location, fingerprint: entry.text.slice(0, FINGERPRINT_CHARS) },
    showable: true,
    preview: preview_(entry.text, 90),
    detail: issue.detail,
  };
}

function applyDocumentFormatFix_(kind, rules, ctx) {
  const body = ctx.body;
  if (kind === 'page') {
    body.setPageWidth(FORMAT_A4.width);
    body.setPageHeight(FORMAT_A4.height);
  } else if (kind === 'margins') {
    if (rules.margins.top) body.setMarginTop(rules.margins.top * PT_PER_CM);
    if (rules.margins.right) body.setMarginRight(rules.margins.right * PT_PER_CM);
    if (rules.margins.bottom) body.setMarginBottom(rules.margins.bottom * PT_PER_CM);
    if (rules.margins.left) body.setMarginLeft(rules.margins.left * PT_PER_CM);
  }
}

function applyParagraphFormatFix_(kind, entry, rules, ctx) {
  const element = entry.element;
  const text = element.editAsText();
  switch (kind) {
    case 'font': text.setFontFamily(rules.font); break;
    case 'size': text.setFontSize(rules.size); break;
    case 'caption': text.setFontSize(rules.captionSize); break;
    case 'color': blackenText_(text); break;
    case 'lineSpacing': element.setLineSpacing(rules.lineSpacing); break;
    case 'alignment': element.setAlignment(DocumentApp.HorizontalAlignment[rules.alignment]); break;
    case 'indent': {
      const start = paragraphValue_(element.getIndentStart(), ctx.styles.NORMAL, DocumentApp.Attribute.INDENT_START) || 0;
      element.setIndentFirstLine(start + rules.indent * PT_PER_CM);
      break;
    }
    case 'heading1':
    case 'heading2': {
      const level = kind === 'heading1' ? rules.heading1 : rules.heading2;
      if (rules.font) text.setFontFamily(rules.font);
      if (level.size) text.setFontSize(level.size);
      if (level.bold) text.setBold(true);
      if (level.uppercase) uppercaseText_(text);
      break;
    }
    case 'headingPeriod': {
      const match = /\.\s*$/.exec(text.getText());
      if (match) text.deleteText(match.index, match.index);
      break;
    }
    case 'chapterPage':
      ctx.body.insertPageBreak(entry.location.path[0]);
      break;
  }
}

function startsOnNewPage_(entry, ctx) {
  if (entry.location.path.length !== 1) return true;
  if (entry.element.findElement(DocumentApp.ElementType.PAGE_BREAK)) return true;
  const index = entry.location.path[0];
  if (index === 0) return true;
  for (let i = index - 1; i >= 0 && i >= index - 3; i--) {
    const previous = castElement_(ctx.body.getChild(i));
    if (!previous || (previous.type !== 'PARAGRAPH' && previous.type !== 'LIST_ITEM')) return false;
    if (previous.element.findElement(DocumentApp.ElementType.PAGE_BREAK)) return true;
    if (previous.element.getText().trim()) return false;
  }
  return false;
}

function runValues_(text, read, fallback, skipLinks) {
  const length = text.getText().length;
  const values = {};
  text.getTextAttributeIndices().forEach(function (start) {
    if (start >= length || (skipLinks && text.getLinkUrl(start))) return;
    let value = read(start);
    if (value === null || value === undefined) value = fallback;
    if (value !== null && value !== undefined) values[String(value)] = value;
  });
  return Object.keys(values).map(function (key) { return values[key]; });
}

function fontsOf_(text, style) {
  const whole = text.getFontFamily();
  if (whole) return [whole];
  return runValues_(text, function (offset) { return text.getFontFamily(offset); }, style[DocumentApp.Attribute.FONT_FAMILY], false);
}

function sizesOf_(text, style) {
  const whole = text.getFontSize();
  if (whole) return [whole];
  return runValues_(text, function (offset) { return text.getFontSize(offset); }, style[DocumentApp.Attribute.FONT_SIZE], false);
}

function isBold_(text, style) {
  const whole = text.isBold();
  if (whole !== null) return whole;
  const values = runValues_(text, function (offset) { return text.isBold(offset); }, style[DocumentApp.Attribute.BOLD], false);
  return values.length > 0 && values.every(function (value) { return value === true; });
}

function nonBlackColors_(text, style) {
  const fallback = style[DocumentApp.Attribute.FOREGROUND_COLOR] || '#000000';
  const whole = text.getForegroundColor();
  if (whole && isBlack_(whole)) return [];
  return runValues_(text, function (offset) { return text.getForegroundColor(offset); }, fallback, true)
    .filter(function (color) { return !isBlack_(color); });
}

function blackenText_(text) {
  const length = text.getText().length;
  const starts = text.getTextAttributeIndices();
  starts.forEach(function (start, i) {
    if (start >= length || text.getLinkUrl(start)) return;
    const end = (i + 1 < starts.length ? starts[i + 1] : length) - 1;
    if (end >= start) text.setForegroundColor(start, end, '#000000');
  });
}

function uppercaseText_(text) {
  const current = text.getText();
  const upper = current.toLocaleUpperCase();
  if (upper.length !== current.length) return;
  const edits = [];
  for (let i = 0; i < current.length; i++) {
    if (current[i] !== upper[i]) edits.push({ at: i, remove: 1, insert: upper[i] });
  }
  applyDocumentEdits_(text, edits);
}

function isBlack_(color) {
  return /^#0{6}$/i.test(String(color));
}

function wrongValues_(values, expected) {
  return values.filter(function (value) { return String(value).toLowerCase() !== expected.toLowerCase(); });
}

function wrongSizes_(values, expected) {
  return values.filter(function (value) { return Math.abs(value - expected) > 0.1; });
}

function paragraphValue_(value, style, attribute) {
  if (value !== null && value !== undefined) return value;
  const inherited = style[attribute];
  return inherited === undefined ? null : inherited;
}

function firstLineIndentCm_(element, style) {
  const first = paragraphValue_(element.getIndentFirstLine(), style, DocumentApp.Attribute.INDENT_FIRST_LINE) || 0;
  const start = paragraphValue_(element.getIndentStart(), style, DocumentApp.Attribute.INDENT_START) || 0;
  return Math.round(((first - start) / PT_PER_CM) * 100) / 100;
}

function cm_(points) {
  return number_(Math.round((points / PT_PER_CM) * 100) / 100);
}

function number_(value) {
  const rounded = String(Math.round(value * 100) / 100);
  return uiLanguage_() === 'pl' ? rounded.replace('.', ',') : rounded;
}

function change_(from, to) {
  return t_('format.change', { from: from, to: to });
}

let formatBareCaption_ = null;

function formatCaption_(text) {
  if (!formatBareCaption_) formatBareCaption_ = new RegExp('^\\s*' + FIG_LABELS + '\\s*(?:nr\\.?\\s*)?\\d+(?:\\.\\d+)*(?:\\s*[.:\\u2013\\u2014-]|\\s*$)', 'iu');
  return !!parseCaption_(text) || formatBareCaption_.test(String(text || ''));
}

function formatBackMatter_(text) {
  const title = styleTitle_(text);
  if (!FORMAT_BACK_MATTER.test(title)) return false;
  if (/^(wykaz|spis|bibliograf|pi.miennictw|aneks|za..cznik|append)/.test(title)) return true;
  if (FORMAT_CONTENT_CHAPTER.test(title)) return false;
  return !(styleChapter_(text) && /^literatur\S* przedmiotu/.test(title));
}

const FORMAT_ABBREVIATIONS = /^(r|w|wyd|np|itp|itd|tzw|ok|ul|al|nr|str|cz|ust|pkt|por|ds|mgr|dr|prof|sp|oprac|zob|tj|jw|ang|godz|mln|mld|tys|z\u0142|proc|etc|Inc|Ltd|Corp|vs)\.$/;

function headingEndsWithPeriod_(text) {
  const clean = String(text || '').trim();
  if (!/[^.]\.$/.test(clean)) return false;
  const last = clean.split(/\s+/).pop();
  return !FORMAT_ABBREVIATIONS.test(last) && !/\.\p{L}+\.$/u.test(last);
}
