#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseDocument } from 'yaml';

const EM_DASH = '\u2014';
const SHARED_COMMIT_SECTIONS = ['Title', 'Body', 'Attribution'];

/**
 * Convert a filesystem path to POSIX separators for deterministic messages and keys.
 */
function toPosix(p) {
  return p.split(path.sep).join('/');
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Parse YAML strictly with unique keys enforced.
 */
export function parseStrictYaml(source, label) {
  const doc = parseDocument(source, { strict: true, uniqueKeys: true });
  const errors = [];
  for (const err of doc.errors) {
    errors.push(`${label}: invalid YAML: ${err.message.split('\n')[0]}`);
  }
  for (const warn of doc.warnings) {
    errors.push(`${label}: YAML warning: ${warn.message.split('\n')[0]}`);
  }
  if (errors.length > 0) {
    return { ok: false, data: null, errors };
  }
  return { ok: true, data: doc.toJS(), errors: [] };
}

/**
 * Extract YAML frontmatter from a Markdown file.
 * Returns { ok, frontmatter, bodyStartLine, errors }.
 */
export function extractFrontmatter(content, label) {
  const normalized = content.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return {
      ok: false,
      frontmatter: null,
      bodyStartLine: 1,
      errors: [`${label}: missing opening YAML frontmatter delimiter '---' on line 1`],
    };
  }
  const lines = normalized.split('\n');
  let closeLineIdx = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (/^---[ \t]*$/.test(lines[i])) {
      closeLineIdx = i;
      break;
    }
  }
  if (closeLineIdx === -1) {
    return {
      ok: false,
      frontmatter: null,
      bodyStartLine: 1,
      errors: [`${label}: missing closing YAML frontmatter delimiter '---'`],
    };
  }
  const frontmatter = lines.slice(1, closeLineIdx).join('\n');
  return {
    ok: true,
    frontmatter,
    bodyStartLine: closeLineIdx + 2,
    errors: [],
  };
}

/**
 * Strip YAML frontmatter while preserving exact 1-based line numbers.
 */
export function stripFrontmatterPreserveLines(content) {
  const normalized = content.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return normalized;
  }
  const lines = normalized.split('\n');
  for (let i = 1; i < lines.length; i += 1) {
    if (/^---[ \t]*$/.test(lines[i])) {
      return [...new Array(i + 1).fill(''), ...lines.slice(i + 1)].join('\n');
    }
  }
  return normalized;
}

function stripBlockquotePrefix(line) {
  let rest = line;
  let depth = 0;
  while (true) {
    const match = rest.match(/^ {0,3}> ?/);
    if (!match) break;
    depth += 1;
    rest = rest.slice(match[0].length);
  }
  return { depth, content: rest };
}

function leadingIndentWidth(str) {
  let width = 0;
  for (let i = 0; i < str.length; i += 1) {
    if (str[i] === ' ') {
      width += 1;
    } else if (str[i] === '\t') {
      width += 4 - (width % 4);
    } else {
      break;
    }
  }
  return width;
}

function advanceWidth(startWidth, str) {
  let width = startWidth;
  for (let i = 0; i < str.length; i += 1) {
    if (str[i] === '\t') {
      width += 4 - (width % 4);
    } else {
      width += 1;
    }
  }
  return width;
}

/**
 * Mask fenced code blocks (including inside blockquotes and list containers)
 * with empty lines, preserving exact 1-based line numbers.
 */
export function maskFencedCodeBlocks(content) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let fence = null;
  const listStack = []; // { blockquoteDepth, contentIndent }

  function currentListIndent(depth) {
    for (let i = listStack.length - 1; i >= 0; i -= 1) {
      if (listStack[i].blockquoteDepth === depth) {
        return listStack[i].contentIndent;
      }
    }
    return 0;
  }

  for (const line of lines) {
    const { depth, content: inner } = stripBlockquotePrefix(line);

    if (fence !== null) {
      if (depth < fence.blockquoteDepth) {
        fence = null;
      } else {
        if (depth === fence.blockquoteDepth) {
          const closeIndent = leadingIndentWidth(inner);
          const trimmed = inner.trimStart();
          const closeMatch = trimmed.match(/^(`{3,}|~{3,})[ \t]*$/);
          if (
            closeMatch &&
            closeIndent <= fence.maxCloseIndent &&
            closeMatch[1][0] === fence.char &&
            closeMatch[1].length >= fence.length
          ) {
            fence = null;
          }
        }
        out.push('');
        continue;
      }
    }

    while (listStack.length > 0 && listStack[listStack.length - 1].blockquoteDepth > depth) {
      listStack.pop();
    }

    if (inner.trim().length === 0) {
      out.push(line);
      continue;
    }

    const lineIndent = leadingIndentWidth(inner);
    while (
      listStack.length > 0 &&
      listStack[listStack.length - 1].blockquoteDepth === depth &&
      lineIndent < listStack[listStack.length - 1].contentIndent
    ) {
      listStack.pop();
    }

    // Consume one or more list markers on this line (e.g. `- ```sh` or `- - ```sh`).
    let rest = inner;
    let col = 0;
    let sawListMarker = false;
    while (true) {
      const listMatch = rest.match(/^([ \t]*)([-+*]|\d{1,9}[.)])([ \t]+)(.*)$/);
      if (!listMatch) break;
      const markerCol = advanceWidth(col, listMatch[1]);
      if (markerCol > currentListIndent(depth) + 3) {
        break;
      }
      const nextCol = advanceWidth(markerCol, listMatch[2] + listMatch[3]);
      listStack.push({ blockquoteDepth: depth, contentIndent: nextCol });
      col = nextCol;
      rest = listMatch[4];
      sawListMarker = true;
    }

    const fenceIndent = sawListMarker
      ? leadingIndentWidth(rest)
      : lineIndent;
    const maxOpenIndent = sawListMarker ? 3 : currentListIndent(depth) + 3;
    const openMatch = rest.trimStart().match(/^(`{3,}|~{3,})(.*)$/);
    if (openMatch && fenceIndent <= maxOpenIndent) {
      const marker = openMatch[1];
      const info = openMatch[2];
      // Per CommonMark, backtick fence info strings cannot contain backticks.
      if (marker[0] === '~' || !info.includes('`')) {
        fence = {
          char: marker[0],
          length: marker.length,
          blockquoteDepth: depth,
          maxCloseIndent: currentListIndent(depth) + 3,
        };
        out.push('');
        continue;
      }
    }

    out.push(line);
  }

  return out.join('\n');
}

/**
 * Mask inline backtick code spans using exact-length closing backtick runs,
 * preserving newlines so line numbers remain exact.
 */
export function maskInlineCodeSpans(text) {
  let out = '';
  let i = 0;

  while (i < text.length) {
    if (text[i] === '\\' && i + 1 < text.length && text[i + 1] === '`') {
      out += '\\`';
      i += 2;
      continue;
    }

    if (text[i] === '`') {
      let runLen = 0;
      while (i + runLen < text.length && text[i + runLen] === '`') {
        runLen += 1;
      }

      let j = i + runLen;
      let closeIdx = -1;
      while (j < text.length) {
        if (text[j] === '\n' && text[j + 1] === '\n') {
          break;
        }
        if (text[j] === '`') {
          let closeLen = 0;
          while (j + closeLen < text.length && text[j + closeLen] === '`') {
            closeLen += 1;
          }
          if (closeLen === runLen) {
            closeIdx = j;
            break;
          }
          j += closeLen;
          continue;
        }
        j += 1;
      }

      if (closeIdx !== -1) {
        const end = closeIdx + runLen;
        for (let k = i; k < end; k += 1) {
          out += text[k] === '\n' ? '\n' : ' ';
        }
        i = end;
        continue;
      }

      out += text.slice(i, i + runLen);
      i += runLen;
      continue;
    }

    out += text[i];
    i += 1;
  }

  return out;
}

/**
 * Extract exact-length inline code spans into placeholders so prose markup
 * stripping (HTML tags, emphasis, links) never alters literal code-span text.
 */
function extractCodeSpansForSlug(text) {
  const spans = [];
  let out = '';
  let i = 0;

  while (i < text.length) {
    if (text[i] === '\\' && i + 1 < text.length && text[i + 1] === '`') {
      out += '\\`';
      i += 2;
      continue;
    }

    if (text[i] === '`') {
      let runLen = 0;
      while (i + runLen < text.length && text[i + runLen] === '`') {
        runLen += 1;
      }

      let j = i + runLen;
      let closeIdx = -1;
      while (j < text.length) {
        if (text[j] === '`') {
          let closeLen = 0;
          while (j + closeLen < text.length && text[j + closeLen] === '`') {
            closeLen += 1;
          }
          if (closeLen === runLen) {
            closeIdx = j;
            break;
          }
          j += closeLen;
          continue;
        }
        j += 1;
      }

      if (closeIdx !== -1) {
        let inner = text.slice(i + runLen, closeIdx);
        if (
          inner.length >= 2 &&
          inner.startsWith(' ') &&
          inner.endsWith(' ') &&
          /[^ ]/.test(inner)
        ) {
          inner = inner.slice(1, -1);
        }
        const idx = spans.length;
        spans.push(inner);
        out += `\uE000${idx}\uE001`;
        i = closeIdx + runLen;
        continue;
      }

      out += text.slice(i, i + runLen);
      i += runLen;
      continue;
    }

    out += text[i];
    i += 1;
  }

  return { text: out, spans };
}

function stripInlineMarkdownForSlug(rawHeading) {
  const extracted = extractCodeSpansForSlug(rawHeading);
  let text = extracted.text;
  // Replace images ![alt](dest) and links [label](dest) with visible text.
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  // Strip HTML tags in prose (never inside protected code spans).
  text = text.replace(/<[^>]+>/g, '');
  // Strip emphasis and strikethrough markers while preserving intraword underscores.
  text = text.replace(/\*\*([^*]+)\*\*/g, '$1');
  text = text.replace(/__([^_]+)__/g, '$1');
  text = text.replace(/~~([^~]+)~~/g, '$1');
  text = text.replace(/\*([^*]+)\*/g, '$1');
  text = text.replace(/(^|[^\p{L}\p{N}_])_([^_]+)_(?=[^\p{L}\p{N}_]|$)/gu, '$1$2');
  // Unescape escaped ASCII punctuation in prose.
  text = text.replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g, '$1');
  // Restore code spans literally.
  return text.replace(/\uE000(\d+)\uE001/g, (_, idx) => extracted.spans[Number(idx)]);
}

/**
 * Compute a GitHub-style base slug for a Markdown heading.
 */
export function slugifyHeading(rawHeading) {
  const plain = stripInlineMarkdownForSlug(rawHeading).trim().toLowerCase();
  return plain.replace(/[^\p{L}\p{M}\p{N} \-_]/gu, '').replace(/ /g, '-');
}

/**
 * Extract heading anchor IDs from a Markdown document, reserving every emitted
 * ID so duplicates never collide with explicit suffixed headings
 * (for example: A, A-1, A -> a, a-1, a-2).
 */
export function extractHeadingIds(content) {
  const body = maskFencedCodeBlocks(stripFrontmatterPreserveLines(content));
  const lines = body.split('\n');
  const emitted = new Set();
  const ids = [];

  for (const line of lines) {
    const match = line.match(/^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/);
    if (!match) continue;
    let rawTitle = (match[2] ?? '').replace(/[ \t]+#+[ \t]*$/, '').trim();
    if (/^#+$/.test(rawTitle)) {
      rawTitle = '';
    }
    const base = slugifyHeading(rawTitle);
    let candidate = base;
    let suffix = 1;
    while (emitted.has(candidate)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    emitted.add(candidate);
    ids.push(candidate);
  }

  return ids;
}

/**
 * Extract top-level `## Heading` sections outside YAML frontmatter and fenced
 * code blocks, preserving each section's raw Markdown body.
 */
export function extractH2Sections(content) {
  const normalized = content.replace(/\r\n/g, '\n');
  const rawLines = normalized.split('\n');
  const maskedLines = maskFencedCodeBlocks(stripFrontmatterPreserveLines(normalized)).split('\n');
  const sections = new Map();
  const duplicates = [];

  const boundaries = [];
  for (let i = 0; i < maskedLines.length; i += 1) {
    const match = maskedLines[i].match(/^ {0,3}(#{1,2})(?:[ \t]+(.*?))?[ \t]*$/);
    if (!match) continue;
    const level = match[1].length;
    let title = (match[2] ?? '').replace(/[ \t]+#+[ \t]*$/, '').trim();
    if (/^#+$/.test(title)) {
      title = '';
    }
    boundaries.push({ lineIdx: i, level, title });
  }

  for (let b = 0; b < boundaries.length; b += 1) {
    const current = boundaries[b];
    if (current.level !== 2) continue;
    const endIdx = b + 1 < boundaries.length ? boundaries[b + 1].lineIdx : rawLines.length;
    const body = rawLines.slice(current.lineIdx + 1, endIdx).join('\n').trim();
    if (sections.has(current.title)) {
      duplicates.push(current.title);
    } else {
      sections.set(current.title, body);
    }
  }

  return { sections, duplicates };
}

function checkSharedCommitSkillSections(absRoot, errors) {
  const baseRel = 'skills/core/commit-message/SKILL.md';
  const jjRel = 'skills/core/jj-commit-message/SKILL.md';
  const baseAbs = path.join(absRoot, baseRel);
  const jjAbs = path.join(absRoot, jjRel);

  if (
    !fs.existsSync(baseAbs) ||
    !fs.statSync(baseAbs).isFile() ||
    !fs.existsSync(jjAbs) ||
    !fs.statSync(jjAbs).isFile()
  ) {
    return;
  }

  const baseExtracted = extractH2Sections(fs.readFileSync(baseAbs, 'utf8'));
  const jjExtracted = extractH2Sections(fs.readFileSync(jjAbs, 'utf8'));

  for (const dup of baseExtracted.duplicates) {
    if (SHARED_COMMIT_SECTIONS.includes(dup)) {
      errors.push(`${baseRel}: duplicate shared section '## ${dup}'`);
    }
  }
  for (const dup of jjExtracted.duplicates) {
    if (SHARED_COMMIT_SECTIONS.includes(dup)) {
      errors.push(`${jjRel}: duplicate shared section '## ${dup}'`);
    }
  }

  for (const heading of SHARED_COMMIT_SECTIONS) {
    const baseBody = baseExtracted.sections.get(heading);
    const jjBody = jjExtracted.sections.get(heading);
    if (baseBody === undefined) {
      errors.push(`${baseRel}: missing required shared section '## ${heading}'`);
    }
    if (jjBody === undefined) {
      errors.push(`${jjRel}: missing required shared section '## ${heading}'`);
    }
    if (baseBody !== undefined && jjBody !== undefined && baseBody !== jjBody) {
      errors.push(
        `${jjRel}: shared section '## ${heading}' differs from ${baseRel} (keep both synced so headless --tools "" and standalone installs stay self-contained)`,
      );
    }
  }
}

function parseLinkDestination(text, openParenIdx) {
  let i = openParenIdx + 1;
  while (i < text.length && (text[i] === ' ' || text[i] === '\t')) {
    i += 1;
  }
  if (i < text.length && text[i] === '\n') {
    i += 1;
    while (i < text.length && (text[i] === ' ' || text[i] === '\t')) {
      i += 1;
    }
  }
  if (i >= text.length) return null;

  let target = '';
  if (text[i] === '<') {
    i += 1;
    const start = i;
    while (i < text.length && text[i] !== '>' && text[i] !== '\n') {
      if (text[i] === '\\' && i + 1 < text.length) {
        i += 2;
        continue;
      }
      i += 1;
    }
    if (i >= text.length || text[i] !== '>') return null;
    target = text.slice(start, i);
    i += 1;
  } else {
    const start = i;
    let parenDepth = 0;
    while (i < text.length) {
      const ch = text[i];
      if (ch === '\\' && i + 1 < text.length) {
        i += 2;
        continue;
      }
      if (ch === ' ' || ch === '\t' || ch === '\n') {
        break;
      }
      if (ch === '(') {
        parenDepth += 1;
      } else if (ch === ')') {
        if (parenDepth === 0) break;
        parenDepth -= 1;
      }
      i += 1;
    }
    target = text.slice(start, i);
  }

  // Skip whitespace and optional link title before closing ')'.
  while (i < text.length && (text[i] === ' ' || text[i] === '\t' || text[i] === '\n')) {
    i += 1;
  }
  if (i < text.length && (text[i] === '"' || text[i] === "'" || text[i] === '(')) {
    const quote = text[i];
    const closeQuote = quote === '(' ? ')' : quote;
    i += 1;
    while (i < text.length && text[i] !== closeQuote) {
      if (text[i] === '\\' && i + 1 < text.length) {
        i += 2;
        continue;
      }
      i += 1;
    }
    if (i >= text.length) return null;
    i += 1;
    while (i < text.length && (text[i] === ' ' || text[i] === '\t' || text[i] === '\n')) {
      i += 1;
    }
  }

  if (i >= text.length || text[i] !== ')') return null;
  return { target, endIdx: i + 1 };
}

/**
 * Extract Markdown inline links, image links, and reference link definitions
 * outside frontmatter, fenced code blocks, and exact-length inline code spans.
 */
export function extractMarkdownLinks(content) {
  const withoutFrontmatter = stripFrontmatterPreserveLines(content);
  const withoutFences = maskFencedCodeBlocks(withoutFrontmatter);
  const masked = maskInlineCodeSpans(withoutFences);
  const links = [];

  // Reference link definitions: [id]: target "optional title"
  const lines = masked.split('\n');
  for (let lineIdx = 0; lineIdx < lines.length; lineIdx += 1) {
    const refMatch = lines[lineIdx].match(
      /^ {0,3}\[[^\]]+\]:[ \t]*(?:<([^>\n]+)>|(\S+))/,
    );
    if (refMatch) {
      links.push({
        target: refMatch[1] ?? refMatch[2],
        line: lineIdx + 1,
      });
    }
  }

  // Inline links [label](dest) and images ![alt](dest).
  const lineAt = (offset) => {
    let line = 1;
    for (let k = 0; k < offset; k += 1) {
      if (masked[k] === '\n') line += 1;
    }
    return line;
  };

  function scanInlineLinks(start, end) {
    let i = start;
    while (i < end) {
      if (masked[i] === '\\' && i + 1 < end) {
        i += 2;
        continue;
      }
      if (masked[i] === '[') {
        // Find matching unescaped ']'.
        let depth = 1;
        let j = i + 1;
        while (j < end && depth > 0) {
          if (masked[j] === '\\' && j + 1 < end) {
            j += 2;
            continue;
          }
          if (masked[j] === '\n' && j + 1 < end && masked[j + 1] === '\n') {
            break;
          }
          if (masked[j] === '[') depth += 1;
          else if (masked[j] === ']') depth -= 1;
          j += 1;
        }
        if (depth === 0) {
          const closeBracketIdx = j - 1;
          if (closeBracketIdx + 1 < end && masked[closeBracketIdx + 1] === '(') {
            const parsed = parseLinkDestination(masked, closeBracketIdx + 1);
            if (parsed !== null && parsed.endIdx <= end) {
              // Also scan inside the label for nested links/images like [![img](a.png)](b.md).
              scanInlineLinks(i + 1, closeBracketIdx);
              links.push({
                target: parsed.target,
                line: lineAt(i),
              });
              i = parsed.endIdx;
              continue;
            }
          }
        }
      }
      i += 1;
    }
  }

  scanInlineLinks(0, masked.length);
  return links;
}

/**
 * Find em dashes (U+2014) outside fenced code blocks.
 */
export function findEmDashes(content) {
  const masked = maskFencedCodeBlocks(content);
  const lines = masked.split('\n');
  const hits = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].includes(EM_DASH)) {
      hits.push(i + 1);
    }
  }
  return hits;
}

function listMarkdownFilesRecursive(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listMarkdownFilesRecursive(full));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      results.push(full);
    }
  }
  return results;
}

/**
 * Collect maintained Markdown documents across the repository.
 * Includes root *.md, .claude-plugin/**\/*.md, .github/**\/*.md, docs/**\/*.md,
 * active skill collections (skills/<non-archive>/**\/*.md), skills/README.md,
 * skills/archive/README.md, and evals/README.md if present.
 * Excludes parked skills under skills/archive/<skill>/** and eval fixtures under evals/<case>/**.
 */
function collectMaintainedMarkdownFiles(rootDir) {
  const files = new Set();

  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.md')) {
      files.add(path.join(rootDir, entry.name));
    }
  }

  for (const dirName of ['.claude-plugin', '.github', 'docs']) {
    for (const file of listMarkdownFilesRecursive(path.join(rootDir, dirName))) {
      files.add(file);
    }
  }

  const evalsReadme = path.join(rootDir, 'evals', 'README.md');
  if (fs.existsSync(evalsReadme) && fs.statSync(evalsReadme).isFile()) {
    files.add(evalsReadme);
  }

  const skillsRoot = path.join(rootDir, 'skills');
  if (fs.existsSync(skillsRoot) && fs.statSync(skillsRoot).isDirectory()) {
    for (const entry of fs.readdirSync(skillsRoot, { withFileTypes: true })) {
      const full = path.join(skillsRoot, entry.name);
      if (entry.isFile() && entry.name.endsWith('.md')) {
        files.add(full);
      } else if (entry.isDirectory()) {
        if (entry.name === 'archive') {
          const archiveReadme = path.join(full, 'README.md');
          if (fs.existsSync(archiveReadme) && fs.statSync(archiveReadme).isFile()) {
            files.add(archiveReadme);
          }
        } else {
          for (const file of listMarkdownFilesRecursive(full)) {
            files.add(file);
          }
        }
      }
    }
  }

  return Array.from(files).sort();
}

function isExternalLink(target) {
  if (target.startsWith('//')) return true;
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(target);
}

/**
 * Validate invocation policy parity between SKILL.md and sibling agents/openai.yaml.
 *
 * Policy contract:
 * - Manual-only skills set `disable-model-invocation: true` in SKILL.md AND must
 *   provide `agents/openai.yaml` with `policy.allow_implicit_invocation: false`.
 * - Model-invocable skills omit `disable-model-invocation` (or set it to `false`)
 *   AND either omit `agents/openai.yaml` or provide a clean `agents/openai.yaml`
 *   without `policy.allow_implicit_invocation: false` (for example, omitting
 *   `policy` or setting `policy.allow_implicit_invocation: true`).
 */
function checkInvocationPolicyParity(skillDir, relSkillDir, frontmatter, errors) {
  const disableModelInvocation = frontmatter['disable-model-invocation'];
  if (
    disableModelInvocation !== undefined &&
    typeof disableModelInvocation !== 'boolean'
  ) {
    errors.push(
      `${relSkillDir}/SKILL.md: 'disable-model-invocation' must be a boolean`,
    );
    return;
  }

  const manualOnly = disableModelInvocation === true;
  const openaiPath = path.join(skillDir, 'agents', 'openai.yaml');
  const relOpenaiPath = `${relSkillDir}/agents/openai.yaml`;
  const hasOpenaiYaml = fs.existsSync(openaiPath);

  if (!hasOpenaiYaml) {
    if (manualOnly) {
      errors.push(
        `${relSkillDir}: SKILL.md sets 'disable-model-invocation: true', so ${relOpenaiPath} must exist and set 'policy.allow_implicit_invocation: false'`,
      );
    }
    return;
  }

  const raw = fs.readFileSync(openaiPath, 'utf8');
  const parsed = parseStrictYaml(raw, relOpenaiPath);
  if (!parsed.ok) {
    errors.push(...parsed.errors);
    return;
  }

  if (!isPlainObject(parsed.data)) {
    errors.push(`${relOpenaiPath}: root YAML value must be a mapping`);
    return;
  }

  const { policy } = parsed.data;
  if (policy !== undefined && !isPlainObject(policy)) {
    errors.push(`${relOpenaiPath}: 'policy' must be a mapping`);
    return;
  }

  const allowImplicit = policy?.allow_implicit_invocation;
  if (allowImplicit !== undefined && typeof allowImplicit !== 'boolean') {
    errors.push(
      `${relOpenaiPath}: 'policy.allow_implicit_invocation' must be a boolean`,
    );
    return;
  }

  const openaiDisablesImplicit = allowImplicit === false;

  if (manualOnly && !openaiDisablesImplicit) {
    errors.push(
      `${relSkillDir}: SKILL.md sets 'disable-model-invocation: true', so ${relOpenaiPath} must set 'policy.allow_implicit_invocation: false'`,
    );
  } else if (!manualOnly && openaiDisablesImplicit) {
    errors.push(
      `${relSkillDir}: ${relOpenaiPath} sets 'policy.allow_implicit_invocation: false', so SKILL.md must set 'disable-model-invocation: true'`,
    );
  }
}

/**
 * Validate a Wolfkit repository at `rootDir`.
 */
export function checkRepo(rootDir) {
  const absRoot = path.resolve(rootDir);
  const errors = [];

  const skillsRoot = path.join(absRoot, 'skills');
  const activeSkills = []; // { collection, folder, absDir, relDir, name }
  const seenSkillNames = new Map();

  // 1. Check active skill directories, forbid parent SKILL.md, validate frontmatter and policy parity.
  if (!fs.existsSync(skillsRoot) || !fs.statSync(skillsRoot).isDirectory()) {
    errors.push('skills/: directory not found');
  } else {
    if (fs.existsSync(path.join(skillsRoot, 'SKILL.md'))) {
      errors.push('skills/SKILL.md: parent SKILL.md is forbidden');
    }

    const collections = fs
      .readdirSync(skillsRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    for (const collection of collections) {
      const collectionDir = path.join(skillsRoot, collection);
      if (fs.existsSync(path.join(collectionDir, 'SKILL.md'))) {
        errors.push(
          `skills/${collection}/SKILL.md: parent SKILL.md is forbidden because it hides nested skills during discovery`,
        );
      }

      // skills/archive/ is excluded from active skill checks and marketplace sync,
      // but archived skills must set metadata.internal: true so the skills CLI
      // hides them during `npx skills add`.
      if (collection === 'archive') {
        const archivedEntries = fs
          .readdirSync(collectionDir, { withFileTypes: true })
          .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
          .map((entry) => entry.name)
          .sort();

        for (const folder of archivedEntries) {
          const skillMdPath = path.join(collectionDir, folder, 'SKILL.md');
          const relSkillMd = `skills/archive/${folder}/SKILL.md`;
          if (!fs.existsSync(skillMdPath) || !fs.statSync(skillMdPath).isFile()) {
            continue;
          }
          const content = fs.readFileSync(skillMdPath, 'utf8');
          const fm = extractFrontmatter(content, relSkillMd);
          if (!fm.ok) {
            errors.push(...fm.errors);
            continue;
          }
          const parsed = parseStrictYaml(fm.frontmatter, relSkillMd);
          if (!parsed.ok) {
            errors.push(...parsed.errors);
            continue;
          }
          if (
            !isPlainObject(parsed.data) ||
            !isPlainObject(parsed.data.metadata) ||
            parsed.data.metadata.internal !== true
          ) {
            errors.push(
              `${relSkillMd}: archived skill must set 'metadata.internal: true' so the skills CLI hides it during installation`,
            );
          }
        }
        continue;
      }

      const skillEntries = fs
        .readdirSync(collectionDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
        .map((entry) => entry.name)
        .sort();

      for (const folder of skillEntries) {
        const skillDir = path.join(collectionDir, folder);
        const relSkillDir = `skills/${collection}/${folder}`;
        const skillMdPath = path.join(skillDir, 'SKILL.md');
        const relSkillMd = `${relSkillDir}/SKILL.md`;

        activeSkills.push({
          collection,
          folder,
          absDir: skillDir,
          relDir: relSkillDir,
        });

        if (!fs.existsSync(skillMdPath) || !fs.statSync(skillMdPath).isFile()) {
          errors.push(`${relSkillDir}: missing SKILL.md`);
          continue;
        }

        const content = fs.readFileSync(skillMdPath, 'utf8');
        const fm = extractFrontmatter(content, relSkillMd);
        if (!fm.ok) {
          errors.push(...fm.errors);
          continue;
        }

        const parsed = parseStrictYaml(fm.frontmatter, relSkillMd);
        if (!parsed.ok) {
          errors.push(...parsed.errors);
          continue;
        }

        if (!isPlainObject(parsed.data)) {
          errors.push(`${relSkillMd}: YAML frontmatter must be a mapping`);
          continue;
        }

        const { name, description } = parsed.data;
        if (typeof name !== 'string' || name.trim().length === 0 || name !== name.trim()) {
          errors.push(
            `${relSkillMd}: frontmatter 'name' must be a non-empty string with no leading or trailing whitespace`,
          );
        } else {
          if (name !== folder) {
            errors.push(
              `${relSkillMd}: frontmatter 'name' (${name}) must match directory name (${folder})`,
            );
          }
          if (seenSkillNames.has(name)) {
            errors.push(
              `${relSkillMd}: duplicate skill name '${name}' (already defined in ${seenSkillNames.get(name)})`,
            );
          } else {
            seenSkillNames.set(name, relSkillDir);
          }
        }

        if (typeof description !== 'string' || description.trim().length === 0) {
          errors.push(
            `${relSkillMd}: frontmatter 'description' must be a non-empty string`,
          );
        }

        checkInvocationPolicyParity(skillDir, relSkillDir, parsed.data, errors);
      }
    }
  }

  // 2. Bidirectional .claude-plugin/marketplace.json sync (ignores skills/archive/).
  const manifestPath = path.join(absRoot, '.claude-plugin', 'marketplace.json');
  const manifestRel = '.claude-plugin/marketplace.json';
  const manifestSkillPaths = new Set();

  if (!fs.existsSync(manifestPath) || !fs.statSync(manifestPath).isFile()) {
    errors.push(`${manifestRel}: file not found`);
  } else {
    let manifest = null;
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    } catch (err) {
      errors.push(`${manifestRel}: invalid JSON: ${err.message}`);
    }

    if (manifest !== null) {
      if (!isPlainObject(manifest) || !Array.isArray(manifest.plugins)) {
        errors.push(`${manifestRel}: must be a JSON object with a 'plugins' array`);
      } else {
        const seenPluginNames = new Set();
        for (let i = 0; i < manifest.plugins.length; i += 1) {
          const plugin = manifest.plugins[i];
          const label = `${manifestRel} plugins[${i}]`;
          if (!isPlainObject(plugin)) {
            errors.push(`${label}: plugin entry must be an object`);
            continue;
          }

          if (typeof plugin.name !== 'string' || plugin.name.trim().length === 0) {
            errors.push(`${label}: 'name' must be a non-empty string`);
          } else if (seenPluginNames.has(plugin.name)) {
            errors.push(`${label}: duplicate plugin name '${plugin.name}'`);
          } else {
            seenPluginNames.add(plugin.name);
          }

          if (typeof plugin.source !== 'string' || !plugin.source.startsWith('./')) {
            errors.push(`${label}: 'source' must be a string starting with './'`);
            continue;
          }

          const absSource = path.resolve(absRoot, plugin.source);
          const relSource = toPosix(path.relative(absRoot, absSource));
          if (relSource === '..' || relSource.startsWith('../') || path.isAbsolute(relSource)) {
            errors.push(`${label}: 'source' (${plugin.source}) escapes repository root`);
            continue;
          }
          if (relSource === 'skills/archive' || relSource.startsWith('skills/archive/')) {
            errors.push(
              `${label}: 'source' (${plugin.source}) must not point into skills/archive/`,
            );
            continue;
          }
          if (!fs.existsSync(absSource) || !fs.statSync(absSource).isDirectory()) {
            errors.push(`${label}: 'source' directory (${plugin.source}) does not exist`);
            continue;
          }
          const realRoot = fs.realpathSync(absRoot);
          const realSource = fs.realpathSync(absSource);
          const realRelSource = toPosix(path.relative(realRoot, realSource));
          if (
            realRelSource === '..' ||
            realRelSource.startsWith('../') ||
            path.isAbsolute(realRelSource)
          ) {
            errors.push(`${label}: 'source' (${plugin.source}) resolves outside repository root`);
            continue;
          }
          if (
            realRelSource === 'skills/archive' ||
            realRelSource.startsWith('skills/archive/')
          ) {
            errors.push(
              `${label}: 'source' (${plugin.source}) resolves into skills/archive/`,
            );
            continue;
          }
          if (fs.existsSync(path.join(absSource, 'SKILL.md'))) {
            errors.push(
              `${relSource}/SKILL.md: parent SKILL.md inside plugin source is forbidden`,
            );
          }

          if (!Array.isArray(plugin.skills)) {
            errors.push(`${label}: 'skills' must be an array`);
            continue;
          }

          const seenInPlugin = new Set();
          for (const skillEntry of plugin.skills) {
            if (
              typeof skillEntry !== 'string' ||
              !skillEntry.startsWith('./') ||
              skillEntry === './'
            ) {
              errors.push(
                `${label}: skill entry '${String(skillEntry)}' must start with './'`,
              );
              continue;
            }
            if (seenInPlugin.has(skillEntry)) {
              errors.push(`${label}: duplicate skill entry '${skillEntry}'`);
              continue;
            }
            seenInPlugin.add(skillEntry);

            const absSkillDir = path.resolve(absSource, skillEntry);
            const relFromSource = toPosix(path.relative(absSource, absSkillDir));
            if (
              relFromSource.startsWith('..') ||
              relFromSource === '' ||
              path.isAbsolute(relFromSource)
            ) {
              errors.push(
                `${label}: skill entry '${skillEntry}' escapes plugin source '${plugin.source}'`,
              );
              continue;
            }

            const relSkillDir = toPosix(path.relative(absRoot, absSkillDir));
            if (relSkillDir === 'skills/archive' || relSkillDir.startsWith('skills/archive/')) {
              errors.push(
                `${label}: archived skill '${relSkillDir}' must not be registered in marketplace.json`,
              );
              continue;
            }
            if (fs.existsSync(absSkillDir)) {
              const realSkillDir = fs.realpathSync(absSkillDir);
              const realRelSkillDir = toPosix(path.relative(realRoot, realSkillDir));
              if (
                realRelSkillDir === '..' ||
                realRelSkillDir.startsWith('../') ||
                path.isAbsolute(realRelSkillDir)
              ) {
                errors.push(
                  `${label}: registered skill '${skillEntry}' resolves outside repository root`,
                );
                continue;
              }
              if (
                realRelSkillDir === 'skills/archive' ||
                realRelSkillDir.startsWith('skills/archive/')
              ) {
                errors.push(
                  `${label}: registered skill '${skillEntry}' resolves into skills/archive/`,
                );
                continue;
              }
            }
            if (manifestSkillPaths.has(relSkillDir)) {
              errors.push(
                `${label}: skill '${relSkillDir}' is registered more than once in marketplace.json`,
              );
              continue;
            }
            manifestSkillPaths.add(relSkillDir);

            const skillMdPath = path.join(absSkillDir, 'SKILL.md');
            if (!fs.existsSync(skillMdPath) || !fs.statSync(skillMdPath).isFile()) {
              errors.push(
                `${label}: registered skill '${skillEntry}' does not resolve to an existing SKILL.md at ${relSkillDir}/SKILL.md`,
              );
            }
          }
        }
      }
    }
  }

  const activeSkillPathSet = new Set(activeSkills.map((s) => s.relDir));
  for (const skill of activeSkills) {
    if (!manifestSkillPaths.has(skill.relDir)) {
      errors.push(
        `${skill.relDir}: active skill on disk is not registered in ${manifestRel}`,
      );
    }
  }
  for (const manifestSkillPath of manifestSkillPaths) {
    if (!activeSkillPathSet.has(manifestSkillPath)) {
      errors.push(
        `${manifestSkillPath}: registered in ${manifestRel} but is not an active skill under skills/{core,incubating}`,
      );
    }
  }

  // 3. Maintained Markdown files: relative links, #heading anchors, and no em dashes.
  const maintainedMdFiles = collectMaintainedMarkdownFiles(absRoot);
  const headingCache = new Map();

  // 4. Shared commit-message section parity between commit-message and jj-commit-message.
  checkSharedCommitSkillSections(absRoot, errors);

  function getHeadingSet(absFilePath) {
    if (!headingCache.has(absFilePath)) {
      const text = fs.readFileSync(absFilePath, 'utf8');
      headingCache.set(absFilePath, new Set(extractHeadingIds(text)));
    }
    return headingCache.get(absFilePath);
  }

  for (const absFile of maintainedMdFiles) {
    const relFile = toPosix(path.relative(absRoot, absFile));
    const content = fs.readFileSync(absFile, 'utf8');

    // Em dash check (excluding fenced code blocks).
    for (const lineNum of findEmDashes(content)) {
      errors.push(
        `${relFile}:${lineNum}: em dash (U+2014) is not allowed in maintained documentation`,
      );
    }

    // Relative link and #heading anchor check.
    const links = extractMarkdownLinks(content);
    for (const { target, line } of links) {
      const trimmed = target.trim();
      if (trimmed.length === 0) {
        errors.push(`${relFile}:${line}: empty Markdown link destination`);
        continue;
      }
      if (isExternalLink(trimmed)) {
        continue;
      }

      const hashIdx = trimmed.indexOf('#');
      const rawPathPart = hashIdx === -1 ? trimmed : trimmed.slice(0, hashIdx);
      const rawFragment = hashIdx === -1 ? null : trimmed.slice(hashIdx + 1);
      const cleanPathPart = rawPathPart.split('?')[0];

      let decodedFragment = null;
      if (rawFragment !== null) {
        try {
          decodedFragment = decodeURIComponent(rawFragment);
        } catch {
          errors.push(
            `${relFile}:${line}: malformed percent-encoding in anchor '#${rawFragment}'`,
          );
          continue;
        }
      }

      if (cleanPathPart === '') {
        // Same-file anchor link.
        const headings = getHeadingSet(absFile);
        if (!decodedFragment || !headings.has(decodedFragment)) {
          errors.push(
            `${relFile}:${line}: broken anchor link '#${rawFragment ?? ''}'`,
          );
        }
        continue;
      }

      let decodedPath = null;
      try {
        decodedPath = decodeURIComponent(cleanPathPart);
      } catch {
        errors.push(
          `${relFile}:${line}: malformed percent-encoding in relative link '${cleanPathPart}'`,
        );
        continue;
      }

      const resolvedTarget = decodedPath.startsWith('/')
        ? path.resolve(absRoot, decodedPath.slice(1))
        : path.resolve(path.dirname(absFile), decodedPath);
      const relTarget = toPosix(path.relative(absRoot, resolvedTarget));

      if (relTarget.startsWith('..') || path.isAbsolute(relTarget)) {
        errors.push(
          `${relFile}:${line}: relative link '${trimmed}' escapes repository root`,
        );
        continue;
      }

      if (!fs.existsSync(resolvedTarget)) {
        errors.push(
          `${relFile}:${line}: broken relative link '${trimmed}' (missing ${relTarget})`,
        );
        continue;
      }

      if (decodedFragment !== null) {
        const stat = fs.statSync(resolvedTarget);
        if (!stat.isFile() || !resolvedTarget.endsWith('.md')) {
          errors.push(
            `${relFile}:${line}: anchor '#${rawFragment}' targets non-Markdown path '${relTarget}'`,
          );
          continue;
        }
        const headings = getHeadingSet(resolvedTarget);
        if (!decodedFragment || !headings.has(decodedFragment)) {
          errors.push(
            `${relFile}:${line}: broken heading anchor '#${rawFragment}' in '${relTarget}'`,
          );
        }
      }
    }
  }

  errors.sort();
  return {
    ok: errors.length === 0,
    errors,
    stats: {
      activeSkills: activeSkills.length,
      maintainedDocs: maintainedMdFiles.length,
    },
  };
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    const argvUrl = pathToFileURL(fs.realpathSync(process.argv[1])).href;
    const selfUrl = pathToFileURL(fs.realpathSync(fileURLToPath(import.meta.url))).href;
    return argvUrl === selfUrl;
  } catch {
    return import.meta.url === pathToFileURL(process.argv[1]).href;
  }
}

if (isMainModule()) {
  const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const rootDir = process.argv[2] ? path.resolve(process.argv[2]) : defaultRoot;
  const result = checkRepo(rootDir);

  if (!result.ok) {
    for (const err of result.errors) {
      console.error(`ERROR: ${err}`);
    }
    console.error(`\nFailed with ${result.errors.length} error(s).`);
    process.exit(1);
  }

  console.log(
    `OK: checked ${result.stats.activeSkills} active skill(s) and ${result.stats.maintainedDocs} maintained doc(s).`,
  );
}
