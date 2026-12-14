import { CONFLICT_MARKER, BASE_MARKER, SEPARATOR_MARKER, THEIRS_MARKER } from './three-way-merge.mjs';

// nutin.config.js after `git merge-file`: its conflict hunks resolved option by option.
// The file is one `key: value, // comment` per line, which user edits and nutin's releases both touch:
// a line-based merge flags a value user changed next to a comment nutin reworded, or an option it added.
// Per option, each side's change is kept (user's value, nutin's comment, nutin's new keys); a hunk
// keeps its markers, as git wrote them, when both changed the same thing or it can't be read that way.

// `key: value` on one line, with an optional trailing comma and comment. Indentation is part of its identity.
const OPTION_RE = /^([ \t]*)([A-Za-z_$][\w$]*)([ \t]*:[ \t]*)(.*)$/;

// Where a value ends and its comment starts: `//` outside a string. null when a string or bracket is left open.
function splitValue(rest) {
  let quote = null;
  let depth = 0;
  for (let i = 0; i < rest.length; i++) {
    const char = rest[i];
    if (quote) {
      if (char === '\\') i++;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '\'' || char === '"' || char === '`') quote = char;
    else if ('{[('.includes(char)) depth++;
    else if ('}])'.includes(char)) depth--;
    else if (char === '/' && rest[i + 1] === '/') return depth === 0 ? { code: rest.slice(0, i), comment: rest.slice(i) } : null;
    if (depth < 0) return null;
  }
  return quote || depth !== 0 ? null : { code: rest, comment: '' };
}

// An option line, or null for anything else (blank, comment, a bracket, a value spanning lines).
function parseOption(raw) {
  const match = raw.match(OPTION_RE);
  if (!match) return null;
  const [, indent, key, separator, rest] = match;
  const split = splitValue(rest);
  if (!split) return null;
  const code = split.code.trimEnd();
  const value = code.replace(/,$/, '').trimEnd();
  if (!value) return null;
  const valueStart = indent.length + key.length + separator.length;
  return {
    raw,
    id: `${indent}${key}`,
    value,
    comment: split.comment,
    valueStart,
    valueEnd: valueStart + value.length,
    commentStart: split.comment ? raw.length - split.comment.length : -1,
  };
}

// The lines of one side: options by id (null if an id repeats), and the other lines in order.
function parseSection(lines) {
  const entries = lines.map((raw) => ({ raw, option: parseOption(raw) }));
  const options = new Map();
  for (const { option } of entries) {
    if (!option) continue;
    if (options.has(option.id)) return null;
    options.set(option.id, option);
  }
  return { entries, options, others: entries.filter(({ option }) => !option).map(({ raw }) => raw) };
}

// `template`'s line with another value; the gap before its comment adjusted to keep the comment's column.
function withValue(template, value) {
  if (template.value === value) return template.raw;
  const { raw, valueStart, valueEnd, commentStart } = template;
  if (commentStart < 0) return `${raw.slice(0, valueStart)}${value}${raw.slice(valueEnd)}`;
  const between = raw.slice(valueEnd, commentStart);
  const punctuation = between.trimEnd();
  const gap = Math.max(1, between.length - punctuation.length - (value.length - template.value.length));
  return `${raw.slice(0, valueStart)}${value}${punctuation}${' '.repeat(gap)}${raw.slice(commentStart)}`;
}

// One option in all three: each side's change, or null when both changed its value differently.
function mergeOption(yours, base, theirs) {
  const userValue = yours.value !== base.value;
  if (userValue && theirs.value !== base.value && yours.value !== theirs.value) return null;
  const value = userValue ? yours.value : theirs.value;
  // A comment user changed is theirs to keep; otherwise nutin's (reworded or not).
  return withValue(yours.comment !== base.comment ? yours : theirs, value);
}

// The hunk's lines without markers, or null to keep it as git wrote it.
function resolveHunk(yoursLines, baseLines, theirsLines) {
  const yours = parseSection(yoursLines);
  const base = parseSection(baseLines);
  const theirs = parseSection(theirsLines);
  if (!yours || !base || !theirs) return null;
  // Comments, blank lines, brackets and values spanning lines: nutin's, if user didn't touch them.
  if (yours.others.join('\n') !== base.others.join('\n')) return null;

  for (const [id, original] of base.options) {
    const mine = yours.options.get(id);
    const next = theirs.options.get(id);
    // Removed by user: only if nutin left it as it was. Removed by nutin: only if user hadn't changed its value.
    if (!mine && next && next.raw !== original.raw) return null;
    if (mine && !next && mine.value !== original.value) return null;
  }

  const out = [];
  let otherIndex = 0;
  for (const { raw, option } of theirs.entries) {
    if (!option) {
      // Its rank among the hunk's other lines: user's lines are placed after one by it.
      out.push({ raw, other: otherIndex++ });
      continue;
    }
    const mine = yours.options.get(option.id);
    const original = base.options.get(option.id);
    if (!original) {
      // Added by nutin; or by both, then only with the same value.
      if (mine && mine.value !== option.value) return null;
      out.push({ id: option.id, raw });
    } else if (mine) {
      const merged = mergeOption(mine, original, option);
      if (merged === null) return null;
      out.push({ id: option.id, raw: merged });
    }
    // Neither: user removed it, nutin left it as it was.
  }

  // Added by user: after the nearest line before it in their version that the output has (an
  // option, or a bracket, comment or blank line), else at the top of the hunk. User's other lines
  // are base's (checked above); they're nutin's too only if nutin left them all as they were.
  // Otherwise one can't be told apart in the output: the hunk keeps its markers rather than put
  // the option in another object.
  const othersKept = theirs.others.join('\n') === base.others.join('\n');
  let top = 0;
  for (let k = 0; k < yours.entries.length; k++) {
    const { raw, option } = yours.entries[k];
    if (!option || base.options.has(option.id) || theirs.options.has(option.id)) continue;

    let anchor = null;
    for (let j = k - 1; j >= 0 && anchor === null; j--) {
      const previous = yours.entries[j];
      if (previous.option) {
        // An option the merge dropped: look further up.
        const at = out.findIndex(({ id }) => id === previous.option.id);
        if (at >= 0) anchor = at;
      } else {
        if (!othersKept) return null;
        const rank = yours.entries.slice(0, j).filter((entry) => !entry.option).length;
        anchor = out.findIndex(({ other }) => other === rank);
      }
    }
    if (anchor === null) out.splice(top++, 0, { id: option.id, raw });
    else out.splice(anchor + 1, 0, { id: option.id, raw });
  }

  return out.map(({ raw }) => raw);
}

// A property starts the line: `key:`.
const PROPERTY_RE = /^\s*[A-Za-z_$][\w$]*\s*:/;

// `line` with a comma after its value, the gap before its comment one space shorter to keep the
// comment's column; as it is when it isn't an option line or already has one.
function withComma(line) {
  const option = parseOption(line);
  if (!option) return line;
  const { raw, valueEnd, commentStart } = option;
  const after = commentStart < 0 ? raw.slice(valueEnd) : raw.slice(valueEnd, commentStart);
  if (after.trimStart().startsWith(',')) return line;
  if (commentStart < 0) return `${raw.slice(0, valueEnd)},${after}`;
  return `${raw.slice(0, valueEnd)},${after.length > 1 ? after.slice(1) : after}${raw.slice(commentStart)}`;
}

// The lines of the resolved hunks that a property follows get the comma before it: a line can take
// user's punctuation while nutin added an option after it, or an option user added can be followed
// by one nutin added. A trailing comma is always valid in an object, so none is removed.
function addMissingCommas(lines, resolved) {
  for (const i of resolved) {
    let next = i + 1;
    while (next < lines.length && (lines[next].trim() === '' || lines[next].trim().startsWith('//'))) next++;
    if (next < lines.length && PROPERTY_RE.test(lines[next])) lines[i] = withComma(lines[i]);
  }
}

export function resolveConfigConflicts(content) {
  const lines = content.split('\n');
  const out = [];
  // The indexes in `out` of the lines resolved hunks wrote.
  const resolvedLines = [];
  let conflictCount = 0;

  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].startsWith(CONFLICT_MARKER)) {
      out.push(lines[i]);
      continue;
    }
    const baseAt = lines.findIndex((line, j) => j > i && line.startsWith(BASE_MARKER));
    const separatorAt = lines.findIndex((line, j) => j > baseAt && line.startsWith(SEPARATOR_MARKER));
    const theirsAt = lines.findIndex((line, j) => j > separatorAt && line.startsWith(THEIRS_MARKER));
    // Not a diff3 hunk: the rest stays as it is.
    if (baseAt < 0 || separatorAt < 0 || theirsAt < 0) {
      out.push(...lines.slice(i));
      conflictCount++;
      break;
    }

    const resolved = resolveHunk(lines.slice(i + 1, baseAt), lines.slice(baseAt + 1, separatorAt), lines.slice(separatorAt + 1, theirsAt));
    if (resolved) {
      resolved.forEach((line) => resolvedLines.push(out.push(line) - 1));
    } else {
      out.push(...lines.slice(i, theirsAt + 1));
      conflictCount++;
    }
    i = theirsAt;
  }

  addMissingCommas(out, resolvedLines);
  return { content: out.join('\n'), conflictCount };
}
