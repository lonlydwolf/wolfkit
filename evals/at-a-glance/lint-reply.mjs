#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_MAX_TABLES = 2;
const SUITE_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_SCENARIOS_PATH = path.join(SUITE_DIR, "scenarios.json");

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

function stripLeadingListMarker(line) {
  let rest = line.trimStart();
  while (true) {
    const match = rest.match(/^(?:[-+*]|\d{1,9}[.)])[ \t]+(.*)$/);
    if (!match) break;
    rest = match[1].trimStart();
  }
  return rest;
}

function leadingIndentWidth(str) {
  let width = 0;
  for (let i = 0; i < str.length; i += 1) {
    if (str[i] === " ") {
      width += 1;
    } else if (str[i] === "\t") {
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
    if (str[i] === "\t") {
      width += 4 - (width % 4);
    } else {
      width += 1;
    }
  }
  return width;
}

/**
 * Splits a Markdown document into prose lines (with fenced code blocks masked to
 * empty strings to preserve 1-based line numbers) and extracted fenced blocks.
 */
export function extractFencedBlocks(markdown) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const proseLines = [];
  const blocks = [];
  const listStack = [];
  let fence = null;

  function currentListIndent(depth) {
    for (let i = listStack.length - 1; i >= 0; i -= 1) {
      if (listStack[i].blockquoteDepth === depth) {
        return listStack[i].contentIndent;
      }
    }
    return 0;
  }

  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx];
    const lineNum = idx + 1;
    const { depth, content: inner } = stripBlockquotePrefix(line);

    if (fence !== null) {
      const endedByQuote = depth < fence.blockquoteDepth;
      const endedByList =
        depth === fence.blockquoteDepth &&
        fence.minContentIndent > 0 &&
        inner.trim().length > 0 &&
        leadingIndentWidth(inner) < fence.minContentIndent;
      if (endedByQuote || endedByList) {
        blocks.push({
          info: fence.info,
          content: fence.contentLines.join("\n"),
          startLine: fence.startLine,
          endLine: lineNum - 1,
        });
        fence = null;
      } else {
        if (depth === fence.blockquoteDepth) {
          const closeIndent = leadingIndentWidth(inner);
          const closeMatch = inner.trimStart().match(/^(`{3,}|~{3,})[ \t]*$/);
          if (
            closeMatch &&
            closeIndent <= fence.maxCloseIndent &&
            closeMatch[1][0] === fence.char &&
            closeMatch[1].length >= fence.length
          ) {
            blocks.push({
              info: fence.info,
              content: fence.contentLines.join("\n"),
              startLine: fence.startLine,
              endLine: lineNum,
            });
            fence = null;
            proseLines.push("");
            continue;
          }
        }
        fence.contentLines.push(inner);
        proseLines.push("");
        continue;
      }
    }

    while (
      listStack.length > 0 &&
      listStack[listStack.length - 1].blockquoteDepth > depth
    ) {
      listStack.pop();
    }

    if (inner.trim().length === 0) {
      proseLines.push(line);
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

    const fenceIndent = sawListMarker ? leadingIndentWidth(rest) : lineIndent;
    const maxOpenIndent = sawListMarker ? 3 : currentListIndent(depth) + 3;
    const openMatch = rest.trimStart().match(/^(`{3,}|~{3,})(.*)$/);
    if (openMatch && fenceIndent <= maxOpenIndent) {
      const marker = openMatch[1];
      const info = openMatch[2].trim();
      if (marker[0] === "~" || !info.includes("`")) {
        fence = {
          char: marker[0],
          length: marker.length,
          info,
          blockquoteDepth: depth,
          minContentIndent: currentListIndent(depth),
          maxCloseIndent: currentListIndent(depth) + 3,
          startLine: lineNum,
          contentLines: [],
        };
        proseLines.push("");
        continue;
      }
    }

    proseLines.push(line);
  }

  if (fence !== null) {
    blocks.push({
      info: fence.info,
      content: fence.contentLines.join("\n"),
      startLine: fence.startLine,
      endLine: lines.length,
    });
  }

  return { proseLines, blocks };
}

function splitTableCells(line) {
  let trimmed = line.trim();
  if (!trimmed.includes("|")) return null;
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|") && !trimmed.endsWith("\\|")) {
    trimmed = trimmed.slice(0, -1);
  }

  const cells = [];
  let current = "";
  for (let i = 0; i < trimmed.length; i += 1) {
    if (trimmed[i] === "\\" && i + 1 < trimmed.length && trimmed[i + 1] === "|") {
      current += "|";
      i += 1;
      continue;
    }
    if (trimmed[i] === "|") {
      cells.push(current);
      current = "";
      continue;
    }
    current += trimmed[i];
  }
  cells.push(current);
  return cells;
}

function isDelimiterRow(line, expectedCols) {
  const cells = splitTableCells(line);
  if (!cells || cells.length === 0 || cells.length !== expectedCols) {
    return false;
  }
  return cells.every((cell) => /^\s*:?-+:?\s*$/.test(cell));
}

/**
 * Extracts GFM pipe tables from already-masked prose lines (including tables
 * nested inside blockquotes at a consistent quote depth).
 */
export function extractTables(proseLines) {
  const tables = [];
  let i = 0;

  while (i < proseLines.length) {
    const header = stripBlockquotePrefix(proseLines[i]);
    const headerCells = splitTableCells(header.content);
    if (headerCells && i + 1 < proseLines.length) {
      const delimiter = stripBlockquotePrefix(proseLines[i + 1]);
      if (
        delimiter.depth === header.depth &&
        isDelimiterRow(delimiter.content, headerCells.length)
      ) {
        let endIdx = i + 1;
        while (endIdx + 1 < proseLines.length) {
          const row = stripBlockquotePrefix(proseLines[endIdx + 1]);
          if (
            row.depth !== header.depth ||
            row.content.trim().length === 0 ||
            !row.content.includes("|")
          ) {
            break;
          }
          endIdx += 1;
        }
        tables.push({
          startLine: i + 1,
          endLine: endIdx + 1,
          dataRows: endIdx - (i + 1),
        });
        i = endIdx + 1;
        continue;
      }
    }
    i += 1;
  }

  return tables;
}

function cleanHeadingTitle(raw) {
  return raw
    .replace(/[ \t]+#+[ \t]*$/, "")
    .trim()
    .replace(/^\d+[.)]\s+/, "")
    .replace(/^[*_`]+|[*_`]+$/g, "")
    .trim();
}

function matchHeadingAt(proseLines, idx, tableLineSet) {
  const lineNum = idx + 1;
  if (tableLineSet.has(lineNum)) return null;

  const { depth, content } = stripBlockquotePrefix(proseLines[idx]);
  if (content.trim().length === 0) return null;

  const atx = content.match(/^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/);
  if (atx) {
    return {
      title: cleanHeadingTitle(atx[2] ?? ""),
      endIdx: idx,
    };
  }

  if (
    idx + 1 < proseLines.length &&
    !tableLineSet.has(lineNum + 1) &&
    !/^[ \t]*(?:[-+*]|\d{1,9}[.)])[ \t]+/.test(content) &&
    !/^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/.test(content)
  ) {
    const next = stripBlockquotePrefix(proseLines[idx + 1]);
    if (next.depth === depth && /^ {0,3}(?:=+|-+)[ \t]*$/.test(next.content)) {
      return {
        title: cleanHeadingTitle(content),
        endIdx: idx + 1,
      };
    }
  }

  return null;
}

function findOpeningBlockEnd(proseLines, tableLineSet) {
  const textAt = (idx) => stripBlockquotePrefix(proseLines[idx]).content.trim();
  let i = 0;
  while (i < proseLines.length && textAt(i).length === 0) {
    i += 1;
  }
  if (i >= proseLines.length) return 0;

  const leadingHeading = matchHeadingAt(proseLines, i, tableLineSet);
  if (leadingHeading) {
    i = leadingHeading.endIdx + 1;
    while (i < proseLines.length && textAt(i).length === 0) {
      i += 1;
    }
    if (i >= proseLines.length || matchHeadingAt(proseLines, i, tableLineSet)) {
      return leadingHeading.endIdx + 1;
    }
  }

  while (
    i < proseLines.length &&
    textAt(i).length > 0 &&
    !matchHeadingAt(proseLines, i, tableLineSet)
  ) {
    i += 1;
  }
  return i; // 1-based line number of last line in the opening block
}

function stripPreambleFormatting(line) {
  let text = line
    .trim()
    .replace(/^#{1,6}[ \t]+/, "")
    .replace(/[ \t]+#+$/, "")
    .trim();
  while (true) {
    const whole = text.match(/^(\*\*|__|\*|_)([\s\S]+?)\1$/);
    if (whole) {
      text = whole[2].trim();
      continue;
    }
    const leading = text.match(/^(\*\*|__|\*|_)([^\n]+?)\1([\s:][\s\S]*)$/);
    if (leading) {
      text = `${leading[2]}${leading[3]}`.trim();
      continue;
    }
    break;
  }
  return text;
}

const META_LABEL_GROUP =
  "(?:at[\\s-]+a[\\s-]+glance|glance|understand|explore)";
const RECAP_LABEL_GROUP =
  "(?:bottom\\s+line|my\\s+verdict|final\\s+verdict|final\\s+summary|summary|in\\s+summary|tl;?\\s*dr|recap|key\\s+takeaways?)";

const BANNED_META_HEADING_RE =
  /^(?:at[\s-]+a[\s-]+glance(?:\b|$)|(?:glance|understand|explore)(?:\s*[:\-–—]|$))/i;

const BANNED_META_PLAIN_RE = new RegExp(
  `^${META_LABEL_GROUP}(?:\\s*:|\\s+[-–—](?:\\s|$))`,
  "i",
);

const BANNED_META_EMPHASIS_INSIDE_RE = new RegExp(
  `^(\\*\\*|__|\\*|_)${META_LABEL_GROUP}(?:\\s*:|\\s+[-–—](?:\\s|$))[^\\n]*?\\1`,
  "i",
);

const BANNED_META_EMPHASIS_OUTSIDE_RE = new RegExp(
  `^(\\*\\*|__|\\*|_)${META_LABEL_GROUP}\\1(?:\\s*:(?:\\s|$)|\\s+[-–—](?:\\s|$)|\\s*$)`,
  "i",
);

const CLOSING_RECAP_HEADING_RE = new RegExp(
  `^${RECAP_LABEL_GROUP}(?:\\s*[:\\-–—]|$)`,
  "i",
);

const CLOSING_RECAP_PLAIN_RE = new RegExp(
  `^${RECAP_LABEL_GROUP}(?:\\s*:|\\s+[-–—](?:\\s|$))`,
  "i",
);

const CLOSING_RECAP_EMPHASIS_INSIDE_RE = new RegExp(
  `^(\\*\\*|__|\\*|_)${RECAP_LABEL_GROUP}(?:\\s*:|\\s+[-–—](?:\\s|$))[^\\n]*?\\1`,
  "i",
);

const CLOSING_RECAP_EMPHASIS_OUTSIDE_RE = new RegExp(
  `^(\\*\\*|__|\\*|_)${RECAP_LABEL_GROUP}\\1(?:\\s*:(?:\\s|$)|\\s+[-–—](?:\\s|$)|\\s*$)`,
  "i",
);

const PREAMBLE_PATTERNS = [
  /^(?:(?:sure|certainly|of course|absolutely)(?:[,!.:]|$)|happy to help(?:[,!.:;\s]|$))/i,
  /^here(?:'s|’s|\s+is|\s+are)\s+(?:your|the|a|an)\s+(?:at[\s-]+a[\s-]+glance\b|analysis\b|answer\b|breakdown\b|brief\b|explanation\b|handoff\b|overview\b|report\b|response\b|review\b|summary\b)/i,
  /^i(?:'ve|’ve|\s+have)\s+finished\s+(?:reading|reviewing|checking|analyzing|tracing)\b/i,
  /^i(?:'m|’m|'ll|’ll|\s+am|\s+will)\s+(?:using|applying|use|apply)\s+(?:the\s+)?[`"']?at[\s-]+a[\s-]+glance[`"']?/i,
];

function matchesExactToken(text, token) {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const prefix = /^\d/.test(token)
    ? "(?<![A-Za-z0-9_])(?<!\\d\\.)"
    : /^[A-Za-z0-9_]/.test(token)
      ? "(?<![A-Za-z0-9_])"
      : "";
  const suffix = /\d$/.test(token)
    ? "(?![A-Za-z0-9_]|\\.\\d)"
    : /[A-Za-z0-9_]$/.test(token)
      ? "(?![A-Za-z0-9_])"
      : "";
  return new RegExp(`${prefix}${escaped}${suffix}`).test(text);
}

function blockContainsCommand(content, command) {
  const target = command.trim();
  if (target.includes("\n")) {
    return content.trim() === target;
  }
  return content.split("\n").some((line) => line.trim() === target);
}

/**
 * Loads lint options for a named scenario from scenarios.json.
 */
export function loadScenarioLintOptions(
  scenarioId,
  scenariosPath = DEFAULT_SCENARIOS_PATH,
) {
  const data = JSON.parse(fs.readFileSync(scenariosPath, "utf8"));
  if (!Array.isArray(data.scenarios)) {
    throw new Error(`Invalid scenarios file: ${scenariosPath}`);
  }
  const scenario = data.scenarios.find((entry) => entry.id === scenarioId);
  if (!scenario) {
    const valid = data.scenarios.map((entry) => entry.id).join(", ");
    throw new Error(`Unknown scenario "${scenarioId}". Valid scenarios: ${valid}`);
  }
  return scenario.lint ?? {};
}

/**
 * Deterministically checks an at-a-glance reply for meta-headings, preambles,
 * closing recaps, table sprawl, word-count bounds, and exact-string retention.
 */
export function lintReply(rawText, options = {}) {
  const errors = [];
  const normalized = String(rawText ?? "").replace(/\r\n/g, "\n");
  const trimmed = normalized.trim();
  const wordCount = trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;

  if (wordCount === 0) {
    return {
      ok: false,
      metrics: { wordCount: 0, tableCount: 0 },
      errors: ["reply is empty"],
    };
  }

  const { proseLines, blocks } = extractFencedBlocks(normalized);
  const tables = extractTables(proseLines);
  const tableLineSet = new Set();
  for (const table of tables) {
    for (let ln = table.startLine; ln <= table.endLine; ln += 1) {
      tableLineSet.add(ln);
    }
  }
  const openingEndLine = findOpeningBlockEnd(proseLines, tableLineSet);

  // 1. Check first non-empty prose line (and the first content line after an
  // optional descriptive title) for filler intro preamble.
  const firstProseIdx = proseLines.findIndex(
    (line) => stripBlockquotePrefix(line).content.trim().length > 0,
  );
  if (firstProseIdx !== -1) {
    const firstLine = stripPreambleFormatting(
      stripBlockquotePrefix(proseLines[firstProseIdx]).content,
    );
    if (PREAMBLE_PATTERNS.some((pattern) => pattern.test(firstLine))) {
      errors.push(
        `line ${firstProseIdx + 1}: filler intro preamble is not allowed ("${firstLine.slice(0, 80)}")`,
      );
    } else {
      const leadingHeading = matchHeadingAt(proseLines, firstProseIdx, tableLineSet);
      if (leadingHeading) {
        let nextIdx = leadingHeading.endIdx + 1;
        while (
          nextIdx < proseLines.length &&
          stripBlockquotePrefix(proseLines[nextIdx]).content.trim().length === 0
        ) {
          nextIdx += 1;
        }
        if (nextIdx < proseLines.length) {
          const afterTitle = stripPreambleFormatting(
            stripBlockquotePrefix(proseLines[nextIdx]).content,
          );
          if (PREAMBLE_PATTERNS.some((pattern) => pattern.test(afterTitle))) {
            errors.push(
              `line ${nextIdx + 1}: filler intro preamble is not allowed ("${afterTitle.slice(0, 80)}")`,
            );
          }
        }
      }
    }
  }

  // 2. Scan masked prose lines for banned meta-headings (ATX and Setext) and
  // closing recaps.
  for (let i = 0; i < proseLines.length; i += 1) {
    const lineNum = i + 1;
    const unquoted = stripBlockquotePrefix(proseLines[i]).content;
    if (unquoted.trim().length === 0) continue;

    const heading = matchHeadingAt(proseLines, i, tableLineSet);
    if (heading) {
      if (BANNED_META_HEADING_RE.test(heading.title)) {
        errors.push(
          `line ${lineNum}: banned skill or layer heading "${heading.title}"`,
        );
      } else if (
        lineNum > openingEndLine &&
        CLOSING_RECAP_HEADING_RE.test(heading.title)
      ) {
        errors.push(
          `line ${lineNum}: closing recap heading "${heading.title}" restates the opening`,
        );
      }
      i = heading.endIdx;
      continue;
    }

    const candidate = stripLeadingListMarker(unquoted);
    if (
      BANNED_META_PLAIN_RE.test(candidate) ||
      BANNED_META_EMPHASIS_INSIDE_RE.test(candidate) ||
      BANNED_META_EMPHASIS_OUTSIDE_RE.test(candidate)
    ) {
      errors.push(
        `line ${lineNum}: banned skill or layer label "${candidate.slice(0, 60)}"`,
      );
      continue;
    }

    if (
      lineNum > openingEndLine &&
      (CLOSING_RECAP_PLAIN_RE.test(candidate) ||
        CLOSING_RECAP_EMPHASIS_INSIDE_RE.test(candidate) ||
        CLOSING_RECAP_EMPHASIS_OUTSIDE_RE.test(candidate))
    ) {
      errors.push(
        `line ${lineNum}: closing recap label "${candidate.slice(0, 60)}" restates the opening`,
      );
    }
  }

  // 3. Table budget check.
  const maxTables =
    options.maxTables === undefined ? DEFAULT_MAX_TABLES : options.maxTables;
  if (maxTables !== null && tables.length > maxTables) {
    errors.push(
      `found ${tables.length} markdown table(s), exceeding maxTables (${maxTables})`,
    );
  }

  // 4. Word count bounds.
  if (options.minWords !== undefined && wordCount < options.minWords) {
    errors.push(`word count ${wordCount} is below minWords (${options.minWords})`);
  }
  if (options.maxWords !== undefined && wordCount > options.maxWords) {
    errors.push(`word count ${wordCount} exceeds maxWords (${options.maxWords})`);
  }

  // 5. Exact verbatim token retention on identifier boundaries.
  if (Array.isArray(options.requiredTokens)) {
    for (const token of options.requiredTokens) {
      if (!matchesExactToken(normalized, token)) {
        errors.push(`missing required verbatim token: "${token}"`);
      }
    }
  }

  // 6. Required fenced command block (complete command line match).
  if (options.requireFencedCommand) {
    const foundInFence = blocks.some((block) =>
      blockContainsCommand(block.content, options.requireFencedCommand),
    );
    if (!foundInFence) {
      errors.push(
        `required command must appear in a fenced code block: "${options.requireFencedCommand}"`,
      );
    }
  }

  return {
    ok: errors.length === 0,
    metrics: {
      wordCount,
      tableCount: tables.length,
      fencedBlockCount: blocks.length,
    },
    errors,
  };
}

function parseNonNegativeInt(raw, flagName) {
  if (!/^\d+$/.test(raw)) {
    throw new Error(`${flagName} expects a non-negative integer, got "${raw}"`);
  }
  return Number.parseInt(raw, 10);
}

function parseCliArgs(argv) {
  const opts = {
    scenario: null,
    maxTables: undefined,
    minWords: undefined,
    maxWords: undefined,
    json: false,
    target: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") {
      opts.json = true;
    } else if (arg === "--scenario") {
      if (i + 1 >= argv.length) throw new Error("--scenario requires a value");
      opts.scenario = argv[++i];
    } else if (arg === "--max-tables") {
      if (i + 1 >= argv.length) throw new Error("--max-tables requires a value");
      opts.maxTables = parseNonNegativeInt(argv[++i], "--max-tables");
    } else if (arg === "--min-words") {
      if (i + 1 >= argv.length) throw new Error("--min-words requires a value");
      opts.minWords = parseNonNegativeInt(argv[++i], "--min-words");
    } else if (arg === "--max-words") {
      if (i + 1 >= argv.length) throw new Error("--max-words requires a value");
      opts.maxWords = parseNonNegativeInt(argv[++i], "--max-words");
    } else if (arg === "--help" || arg === "-h") {
      opts.help = true;
    } else if (arg.startsWith("-") && arg !== "-") {
      throw new Error(`Unknown option: ${arg}`);
    } else if (opts.target === null) {
      opts.target = arg;
    } else {
      throw new Error(`Unexpected extra argument: ${arg}`);
    }
  }

  return opts;
}

function usage() {
  return [
    "Usage: node evals/at-a-glance/lint-reply.mjs [options] <reply-file | ->",
    "",
    "Options:",
    "  --scenario <id>      Load required tokens, table cap, and word bounds from scenarios.json",
    "  --max-tables <n>     Override maximum allowed Markdown tables (default: 2)",
    "  --min-words <n>      Require at least <n> words",
    "  --max-words <n>      Allow at most <n> words",
    "  --json               Print JSON report",
    "  -h, --help           Show this help",
  ].join("\n");
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    return (
      fs.realpathSync(process.argv[1]) ===
      fs.realpathSync(fileURLToPath(import.meta.url))
    );
  } catch {
    return false;
  }
}

if (isMainModule()) {
  try {
    const cli = parseCliArgs(process.argv.slice(2));
    if (cli.help) {
      console.log(usage());
      process.exit(0);
    }
    if (!cli.target) {
      console.error(usage());
      process.exit(2);
    }

    const scenarioOpts = cli.scenario
      ? loadScenarioLintOptions(cli.scenario)
      : {};
    const mergedOpts = {
      ...scenarioOpts,
      ...(cli.maxTables !== undefined ? { maxTables: cli.maxTables } : {}),
      ...(cli.minWords !== undefined ? { minWords: cli.minWords } : {}),
      ...(cli.maxWords !== undefined ? { maxWords: cli.maxWords } : {}),
    };

    const content =
      cli.target === "-"
        ? fs.readFileSync(0, "utf8")
        : fs.readFileSync(cli.target, "utf8");
    const result = lintReply(content, mergedOpts);

    if (cli.json) {
      console.log(JSON.stringify(result, null, 2));
    } else if (result.ok) {
      console.log(
        `OK: ${result.metrics.wordCount} word(s), ${result.metrics.tableCount} table(s), 0 error(s).`,
      );
    } else {
      console.error(`Reply lint failed with ${result.errors.length} error(s):`);
      for (const err of result.errors) {
        console.error(`  - ${err}`);
      }
    }
    process.exit(result.ok ? 0 : 1);
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    process.exit(2);
  }
}
