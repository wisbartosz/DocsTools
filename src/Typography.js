const TYPO_NBSP = ' ';
const TYPO_KINDS = ['orphan', 'quotes', 'dash', 'ellipsis', 'spaces', 'punctuation'];
const TYPO_LINK_SENSITIVE = { quotes: true, dash: true, ellipsis: true };

const TYPO_RULES = {
  orphan: function (text) {
    return matchAll_(text, /(?<=^|[\s (\[„"'])[aiouwzAIOUWZ] (?=[^\s ])/g, function (m) {
      return { start: m.index, end: m.index + 2, edits: [{ at: m.index + 1, remove: 1, insert: TYPO_NBSP }] };
    });
  },
  quotes: function (text) {
    const polish = [];
    const span = /„[^„”\n\r\u000b]{0,300}”/g;
    let found;
    while ((found = span.exec(text)) !== null) polish.push([found.index, found.index + found[0].length]);
    return matchAll_(text, /(„|(?<!\d)")([^„“”"\n\r\u000b]{1,300})([“”"])/g, function (m) {
      const open = m[1];
      const close = m[3];
      if (open === '„' && close === '”') return null;
      const end = m.index + m[0].length;
      const nested = polish.some(function (p) { return m.index >= p[0] && end <= p[1]; });
      if (nested) return null;
      const edits = [];
      if (close !== '”') edits.push({ at: end - 1, remove: 1, insert: '”' });
      if (open !== '„') edits.push({ at: m.index, remove: 1, insert: '„' });
      return { start: m.index, end: end, edits: edits };
    });
  },
  dash: function (text) {
    const spaced = matchAll_(text, /(?<=\S) - (?=\S)/g, function (m) {
      return { start: m.index, end: m.index + 3, edits: [{ at: m.index + 1, remove: 1, insert: '–' }] };
    });
    const ranges = matchAll_(text, /(\d{1,4})-(\d{1,4})(?![\w\-\/])/g, function (m) {
      return numberRange_(text, m);
    });
    return spaced.concat(ranges).sort(function (a, b) { return a.start - b.start; });
  },
  ellipsis: function (text) {
    return matchAll_(text, /(?<!\.)\.\.\.(?!\.)/g, function (m) {
      return { start: m.index, end: m.index + 3, edits: [{ at: m.index, remove: 3, insert: '…' }] };
    });
  },
  spaces: function (text) {
    return matchAll_(text, / {2,}/g, function (m) {
      return { start: m.index, end: m.index + m[0].length, edits: [{ at: m.index + 1, remove: m[0].length - 1, insert: '' }] };
    });
  },
  punctuation: function (text) {
    const before = matchAll_(text, /(?<=[^\s ]) +(?=[,.;:!?](?:\s|$)|\))/g, function (m) {
      const end = m.index + m[0].length;
      return { start: m.index, end: end + 1, edits: [{ at: m.index, remove: m[0].length, insert: '' }] };
    });
    const after = matchAll_(text, /(?<=[(„]) +/g, function (m) {
      return { start: m.index - 1, end: m.index + m[0].length, edits: [{ at: m.index, remove: m[0].length, insert: '' }] };
    });
    return before.concat(after).sort(function (a, b) { return a.start - b.start; });
  },
};

function numberRange_(text, m) {
  const start = m.index;
  const first = m[1];
  const second = m[2];
  const before = text.slice(Math.max(0, start - 12), start);
  const previous = start > 0 ? text.charAt(start - 1) : '';
  const afterPagePrefix = /(?:^|[^\w])(?:s|ss|str|pp|p)\.\s?$/.test(before);
  if (previous && /[\w\-\/.]/.test(previous) && !afterPagePrefix) return null;
  if (/(?:issn|isbn|tel)\.?:?\s*$/i.test(before)) return null;
  if (/^0/.test(first) || /^0/.test(second)) return null;
  const following = text.slice(start + m[0].length, start + m[0].length + 3);
  const postalCode = first.length === 2 && second.length === 3 && /^\s+[A-ZÀ-ſ]/.test(following) && !/^\s+[a-z]/.test(following);
  if (postalCode && !afterPagePrefix) return null;
  const isYear = function (value) { return value.length === 4 && Number(value) >= 1000 && Number(value) <= 2099; };
  const pageRange = afterPagePrefix || previous === ':' || (Number(second) > Number(first) && Number(second) - Number(first) <= 300);
  if ((first.length === 4 || second.length === 4) && !(isYear(first) && isYear(second)) && !pageRange) return null;
  return { start: start, end: start + m[0].length, edits: [{ at: start + first.length, remove: 1, insert: '–' }] };
}

function findTypographyIssues_(text, kinds) {
  const issues = [];
  (kinds || TYPO_KINDS).forEach(function (kind) {
    TYPO_RULES[kind](text).forEach(function (issue) {
      issue.kind = kind;
      issue.original = text.slice(issue.start, issue.end);
      issues.push(issue);
    });
  });
  return issues;
}

function typographyEdits_(issues) {
  const accepted = [];
  issues.slice().sort(function (a, b) { return a.start - b.start; }).forEach(function (issue) {
    const clash = issue.edits.some(function (edit) {
      return accepted.some(function (other) {
        return edit.at < other.at + Math.max(other.remove, 1) && other.at < edit.at + Math.max(edit.remove, 1);
      });
    });
    if (!clash) Array.prototype.push.apply(accepted, issue.edits);
  });
  return accepted;
}

function matchAll_(text, pattern, build) {
  const results = [];
  let m;
  pattern.lastIndex = 0;
  while ((m = pattern.exec(text)) !== null) {
    if (m[0].length === 0) pattern.lastIndex++;
    const issue = build(m);
    if (issue) results.push(issue);
  }
  return results;
}

const TYPO_CONTEXT_CHARS = 30;
const TYPO_MAX_MATCH_CHARS = 80;

function checkTypography() {
  const groups = checkGroups_(TYPO_KINDS);
  typographyTexts_().forEach(function (entry, order) {
    entry.order = order;
    typographyIssuesFor_(entry).forEach(function (issue) {
      groups.add(issue.kind, function () { return describeTypographyIssue_(entry, issue); });
    });
  });
  return { groups: groups.list() };
}

function showTypographyIssue(ref) {
  const found = locateTypographyIssue_(ref);
  const doc = DocumentApp.getActiveDocument();
  selectRange_(doc, function () { return doc.newRange().addElement(found.entry.text, found.issue.start, found.issue.end - 1); });
}

function fixTypographyIssue(ref) {
  const found = locateTypographyIssue_(ref);
  const before = countByKind_(typographyIssuesFor_(found.entry));
  applyDocumentEdits_(found.entry.text, found.issue.edits);
  if (ref.keepCursor) keepCursorAt_(found.entry.text, found.issue.start);
  const issues = typographyIssuesFor_(found.entry);
  return {
    key: ref.key,
    before: before,
    after: countByKind_(issues),
    items: issues.map(function (issue) { return describeTypographyIssue_(found.entry, issue); }),
  };
}

function fixTypographyKind(kind) {
  if (TYPO_KINDS.indexOf(kind) < 0) throw userError_('typo.err.changed');
  let found = 0;
  typographyTexts_().forEach(function (entry) {
    const issues = typographyIssuesFor_(entry, [kind]);
    if (!issues.length) return;
    found += issues.length;
    applyDocumentEdits_(entry.text, typographyEdits_(issues));
  });
  const result = checkTypography();
  const left = result.groups.filter(function (group) { return group.kind === kind; })[0].count;
  return { fixed: Math.max(0, found - left), result: result };
}

function typographyIssuesFor_(entry, kinds) {
  const text = entry.text.getText();
  return findTypographyIssues_(text, kinds).filter(function (issue) {
    if (!TYPO_LINK_SENSITIVE[issue.kind]) return true;
    return !entry.text.getLinkUrl(issue.start) && !entry.text.getLinkUrl(issue.end - 1);
  });
}

function describeTypographyIssue_(entry, issue) {
  const text = entry.text.getText();
  const from = Math.max(0, issue.start - TYPO_CONTEXT_CHARS);
  let match = issue.original;
  if (match.length > TYPO_MAX_MATCH_CHARS) match = match.slice(0, 45) + ' … ' + match.slice(-30);
  return {
    ref: { key: entry.key, location: entry.location, start: issue.start, kind: issue.kind, original: issue.original },
    order: entry.order,
    footnote: entry.location.footnote >= 0,
    before: (from > 0 ? '…' : '') + text.slice(from, issue.start),
    match: match,
    after: text.slice(issue.end, issue.end + TYPO_CONTEXT_CHARS) + (issue.end + TYPO_CONTEXT_CHARS < text.length ? '…' : ''),
  };
}

function countByKind_(issues) {
  const counts = {};
  issues.forEach(function (issue) { counts[issue.kind] = (counts[issue.kind] || 0) + 1; });
  return counts;
}

function typographyTexts_() {
  const doc = DocumentApp.getActiveDocument();
  const body = doc.getBody();
  const bodyTexts = [];
  collectTexts_(body, { footnote: -1, path: [] }, bodyTexts);
  const out = outsideTitlePage_(bodyTexts, titlePageEnd_(body));
  doc.getFootnotes().forEach(function (footnote, index) {
    const contents = footnote.getFootnoteContents();
    if (contents) collectTexts_(contents, { footnote: index, path: [] }, out);
  });
  return out;
}

function collectTexts_(container, location, out) {
  const count = container.getNumChildren();
  for (let i = 0; i < count; i++) {
    const child = castElement_(container.getChild(i));
    if (!child) continue;
    const childLocation = { footnote: location.footnote, path: location.path.concat(i) };
    if (child.isText) {
      out.push({ text: child.element, location: childLocation, key: locationKey_(childLocation) });
    } else {
      collectTexts_(child.element, childLocation, out);
    }
  }
}

function locateTypographyIssue_(ref) {
  const entry = resolveLocation_(ref.location);
  if (!entry) throw userError_('typo.err.changed');
  const issue = typographyIssuesFor_(entry, [ref.kind]).filter(function (candidate) {
    return candidate.start === ref.start && candidate.original === ref.original;
  })[0];
  if (!issue) throw userError_('typo.err.changed');
  return { entry: entry, issue: issue };
}
