#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const EM_DASH = "\u2014";
export const REQUIRED_RUBRIC_SECTIONS = [
  "Scoring",
  "Checks",
  "Model-family checks",
];

const KEBAB_CASE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function toPosixRelative(fromDir, targetPath) {
  return path.relative(fromDir, targetPath).split(path.sep).join("/");
}

/**
 * Returns 1-indexed line numbers containing an em dash (U+2014).
 */
export function findEmDashLines(text) {
  const matches = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].includes(EM_DASH)) {
      matches.push({ line: i + 1, text: lines[i] });
    }
  }
  return matches;
}

/**
 * Extracts markdown headings outside fenced code blocks.
 */
function extractHeadings(markdown) {
  const headings = [];
  const lines = markdown.split(/\r?\n/);
  let inFence = false;
  let fenceMarker = "";
  let fenceLen = 0;

  for (const line of lines) {
    if (!inFence) {
      const openMatch = line.match(/^\s*(`{3,}|~{3,})/);
      if (openMatch) {
        inFence = true;
        fenceMarker = openMatch[1][0];
        fenceLen = openMatch[1].length;
        continue;
      }
    } else {
      const closeMatch = line.match(/^\s*(`{3,}|~{3,})\s*$/);
      if (
        closeMatch &&
        closeMatch[1][0] === fenceMarker &&
        closeMatch[1].length >= fenceLen
      ) {
        inFence = false;
        fenceMarker = "";
        fenceLen = 0;
      }
      continue;
    }

    const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*$/);
    if (headingMatch) {
      headings.push({
        level: headingMatch[1].length,
        title: headingMatch[2].replace(/\s+#+\s*$/, "").trim(),
      });
    }
  }

  return headings;
}

/**
 * Safely resolves a relative path inside baseDir and rejects traversal or symlinks escaping baseDir.
 */
function resolveInsideDir(baseDir, relPath) {
  if (!isNonEmptyString(relPath)) {
    return { ok: false, reason: "path must be a non-empty string" };
  }
  if (path.isAbsolute(relPath)) {
    return { ok: false, reason: `path must be relative, got "${relPath}"` };
  }

  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, relPath);
  const rel = path.relative(resolvedBase, resolvedTarget);
  if (
    rel === "" ||
    rel === ".." ||
    rel.startsWith(`..${path.sep}`) ||
    path.isAbsolute(rel)
  ) {
    return {
      ok: false,
      reason: `path escapes suite directory: "${relPath}"`,
    };
  }

  if (!fs.existsSync(resolvedTarget)) {
    return { ok: false, reason: `file not found: "${relPath}"` };
  }

  const stat = fs.statSync(resolvedTarget);
  if (!stat.isFile()) {
    return { ok: false, reason: `expected a file, got "${relPath}"` };
  }

  const realBase = fs.realpathSync(resolvedBase);
  const realTarget = fs.realpathSync(resolvedTarget);
  const realRel = path.relative(realBase, realTarget);
  if (
    realRel === "" ||
    realRel === ".." ||
    realRel.startsWith(`..${path.sep}`) ||
    path.isAbsolute(realRel)
  ) {
    return {
      ok: false,
      reason: `symlink escapes suite directory: "${relPath}"`,
    };
  }

  return { ok: true, resolved: resolvedTarget, posixRelative: toPosixRelative(resolvedBase, resolvedTarget) };
}

function listFilesRecursive(dir) {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith(".")) {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Validates a single eval suite directory.
 */
export function validateSuite(suiteDir, suiteName = path.basename(suiteDir)) {
  const errors = [];
  const scenariosPath = path.join(suiteDir, "scenarios.json");
  const referencedFixtures = new Set();
  let scenarioCount = 0;

  if (!fs.existsSync(scenariosPath) || !fs.statSync(scenariosPath).isFile()) {
    errors.push(`${suiteName}: missing scenarios.json`);
    return { suite: suiteName, scenarioCount: 0, fixtureCount: 0, errors };
  }

  let data;
  try {
    data = JSON.parse(fs.readFileSync(scenariosPath, "utf8"));
  } catch (err) {
    errors.push(`${suiteName}/scenarios.json: invalid JSON (${err.message})`);
    return { suite: suiteName, scenarioCount: 0, fixtureCount: 0, errors };
  }

  if (!isPlainObject(data)) {
    errors.push(`${suiteName}/scenarios.json: root value must be a JSON object`);
    return { suite: suiteName, scenarioCount: 0, fixtureCount: 0, errors };
  }

  if (data.schemaVersion !== 1) {
    errors.push(`${suiteName}/scenarios.json: "schemaVersion" must be 1`);
  }

  if (!isNonEmptyString(data.suite)) {
    errors.push(`${suiteName}/scenarios.json: "suite" must be a non-empty string`);
  } else if (data.suite !== suiteName) {
    errors.push(
      `${suiteName}/scenarios.json: "suite" ("${data.suite}") must match directory name ("${suiteName}")`,
    );
  }

  if (!isNonEmptyString(data.skill) || !KEBAB_CASE_RE.test(data.skill)) {
    errors.push(
      `${suiteName}/scenarios.json: "skill" must be a non-empty kebab-case string`,
    );
  }

  if (!isNonEmptyString(data.description)) {
    errors.push(
      `${suiteName}/scenarios.json: "description" must be a non-empty string`,
    );
  }

  if (!isNonEmptyString(data.rubric)) {
    errors.push(
      `${suiteName}/scenarios.json: "rubric" must be a non-empty relative path`,
    );
  } else {
    const rubricCheck = resolveInsideDir(suiteDir, data.rubric);
    if (!rubricCheck.ok) {
      errors.push(`${suiteName}/scenarios.json: invalid "rubric" (${rubricCheck.reason})`);
    } else {
      const rubricContent = fs.readFileSync(rubricCheck.resolved, "utf8");
      if (rubricContent.trim().length === 0) {
        errors.push(`${suiteName}/${data.rubric}: rubric file must not be empty`);
      }

      for (const hit of findEmDashLines(rubricContent)) {
        errors.push(
          `${suiteName}/${data.rubric}:${hit.line}: em dash (U+2014) is not allowed`,
        );
      }

      const headings = extractHeadings(rubricContent);
      const hasH1 = headings.some((h) => h.level === 1);
      if (!hasH1) {
        errors.push(`${suiteName}/${data.rubric}: missing top-level "# " heading`);
      }

      const h2Titles = new Set(
        headings.filter((h) => h.level === 2).map((h) => h.title),
      );
      for (const section of REQUIRED_RUBRIC_SECTIONS) {
        if (!h2Titles.has(section)) {
          errors.push(
            `${suiteName}/${data.rubric}: missing required section "## ${section}"`,
          );
        }
      }
    }
  }

  if (!Array.isArray(data.scenarios) || data.scenarios.length === 0) {
    errors.push(
      `${suiteName}/scenarios.json: "scenarios" must be a non-empty array`,
    );
  } else {
    scenarioCount = data.scenarios.length;
    const seenIds = new Set();

    data.scenarios.forEach((scenario, index) => {
      const prefix = `${suiteName}/scenarios.json: scenarios[${index}]`;
      if (!isPlainObject(scenario)) {
        errors.push(`${prefix} must be an object`);
        return;
      }

      if (!isNonEmptyString(scenario.id) || !KEBAB_CASE_RE.test(scenario.id)) {
        errors.push(`${prefix}.id must be a non-empty kebab-case string`);
      } else if (seenIds.has(scenario.id)) {
        errors.push(`${prefix}.id "${scenario.id}" is duplicated`);
      } else {
        seenIds.add(scenario.id);
      }

      if (!isNonEmptyString(scenario.title)) {
        errors.push(`${prefix}.title must be a non-empty string`);
      }

      if (!isNonEmptyString(scenario.prompt)) {
        errors.push(`${prefix}.prompt must be a non-empty string`);
      }

      if (!Array.isArray(scenario.checks) || scenario.checks.length === 0) {
        errors.push(`${prefix}.checks must be a non-empty array of strings`);
      } else {
        scenario.checks.forEach((check, checkIndex) => {
          if (!isNonEmptyString(check)) {
            errors.push(
              `${prefix}.checks[${checkIndex}] must be a non-empty string`,
            );
          }
        });
      }

      if (scenario.fixtures !== undefined) {
        if (!Array.isArray(scenario.fixtures)) {
          errors.push(`${prefix}.fixtures must be an array when provided`);
        } else {
          scenario.fixtures.forEach((fixturePath, fixtureIndex) => {
            const fixtureCheck = resolveInsideDir(suiteDir, fixturePath);
            if (!fixtureCheck.ok) {
              errors.push(
                `${prefix}.fixtures[${fixtureIndex}]: ${fixtureCheck.reason}`,
              );
              return;
            }

            const rawFixture = fs.readFileSync(fixtureCheck.resolved, "utf8");
            if (rawFixture.trim().length === 0) {
              errors.push(
                `${prefix}.fixtures[${fixtureIndex}]: fixture file "${fixturePath}" is empty`,
              );
            } else if (fixturePath.endsWith(".json")) {
              try {
                JSON.parse(rawFixture);
              } catch (err) {
                errors.push(
                  `${prefix}.fixtures[${fixtureIndex}]: invalid JSON in "${fixturePath}" (${err.message})`,
                );
              }
            }

            referencedFixtures.add(fixtureCheck.posixRelative);
          });
        }
      }
    });
  }

  const fixturesDir = path.join(suiteDir, "fixtures");
  if (fs.existsSync(fixturesDir) && fs.statSync(fixturesDir).isDirectory()) {
    const actualFixtures = listFilesRecursive(fixturesDir);
    for (const filePath of actualFixtures) {
      const rel = toPosixRelative(suiteDir, filePath);
      if (!referencedFixtures.has(rel)) {
        errors.push(
          `${suiteName}: unreferenced fixture file "${rel}" is not listed in scenarios.json`,
        );
      }
    }
  }

  return {
    suite: suiteName,
    scenarioCount,
    fixtureCount: referencedFixtures.size,
    errors,
  };
}

/**
 * Validates an entire evals/ root directory.
 */
export function validateEvals(evalsDir) {
  const errors = [];
  const suites = [];

  if (!fs.existsSync(evalsDir) || !fs.statSync(evalsDir).isDirectory()) {
    return {
      ok: false,
      suites,
      errors: [`evals directory not found: "${evalsDir}"`],
    };
  }

  const readmePath = path.join(evalsDir, "README.md");
  if (!fs.existsSync(readmePath) || !fs.statSync(readmePath).isFile()) {
    errors.push("evals/README.md: missing required README.md");
  } else {
    const readmeText = fs.readFileSync(readmePath, "utf8");
    if (readmeText.trim().length === 0) {
      errors.push("evals/README.md: file must not be empty");
    }
    for (const hit of findEmDashLines(readmeText)) {
      errors.push(
        `evals/README.md:${hit.line}: em dash (U+2014) is not allowed`,
      );
    }
  }

  const entries = fs
    .readdirSync(evalsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (entries.length === 0) {
    errors.push("no eval suite directories found");
  }

  for (const entry of entries) {
    const suiteDir = path.join(evalsDir, entry.name);
    const result = validateSuite(suiteDir, entry.name);
    suites.push(result);
    errors.push(...result.errors);
  }

  return {
    ok: errors.length === 0,
    suites,
    errors,
  };
}

function isMainModule() {
  if (!process.argv[1]) {
    return false;
  }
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
  const defaultDir = path.dirname(fileURLToPath(import.meta.url));
  const targetDir = process.argv[2] ? path.resolve(process.argv[2]) : defaultDir;
  const result = validateEvals(targetDir);

  if (!result.ok) {
    console.error(`Eval validation failed with ${result.errors.length} error(s):`);
    for (const error of result.errors) {
      console.error(`  - ${error}`);
    }
    process.exit(1);
  }

  const totalScenarios = result.suites.reduce(
    (sum, s) => sum + s.scenarioCount,
    0,
  );
  const totalFixtures = result.suites.reduce(
    (sum, s) => sum + s.fixtureCount,
    0,
  );
  console.log(
    `OK: validated ${result.suites.length} suite(s), ${totalScenarios} scenario(s), ${totalFixtures} fixture(s).`,
  );
}
