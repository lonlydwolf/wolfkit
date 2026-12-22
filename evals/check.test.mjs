import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { EM_DASH, validateEvals } from "./check.mjs";

const EVALS_DIR = path.dirname(fileURLToPath(import.meta.url));
const CHECK_SCRIPT = path.join(EVALS_DIR, "check.mjs");

function makeTempEvals(setupFn) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "wolfkit-evals-test-"));
  try {
    fs.writeFileSync(
      path.join(tmpDir, "README.md"),
      "# Sample Evals\n\nDeterministic validation fixture.\n",
    );
    const suiteDir = path.join(tmpDir, "sample-skill");
    fs.mkdirSync(path.join(suiteDir, "fixtures"), { recursive: true });
    fs.writeFileSync(
      path.join(suiteDir, "rubric.md"),
      [
        "# Sample Rubric",
        "",
        "## Scoring",
        "Pass or fail.",
        "",
        "## Checks",
        "- Keep outputs concise.",
        "",
        "## Model-family checks",
        "- Check Anthropic, OpenAI, and Google behavior.",
        "",
      ].join("\n"),
    );
    fs.writeFileSync(
      path.join(suiteDir, "fixtures", "input.json"),
      JSON.stringify({ items: ["a", "b"] }, null, 2),
    );
    fs.writeFileSync(
      path.join(suiteDir, "scenarios.json"),
      JSON.stringify(
        {
          schemaVersion: 1,
          suite: "sample-skill",
          skill: "sample-skill",
          description: "Sample evaluation suite.",
          rubric: "rubric.md",
          scenarios: [
            {
              id: "basic-case",
              title: "Basic scenario",
              prompt: "Run the sample check.",
              fixtures: ["fixtures/input.json"],
              checks: ["Produces expected result."],
            },
          ],
        },
        null,
        2,
      ),
    );

    if (setupFn) {
      setupFn(tmpDir, suiteDir);
    }
    return tmpDir;
  } catch (err) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    throw err;
  }
}

test("repository evals/ directory passes validation", () => {
  const result = validateEvals(EVALS_DIR);
  assert.equal(result.ok, true, `Unexpected errors:\n${result.errors.join("\n")}`);
  assert.ok(result.suites.length > 0, "Expected at least one eval suite");
});

test("CLI exits 0 and prints summary format on valid evals/ directory", () => {
  const stdout = execFileSync(process.execPath, [CHECK_SCRIPT], {
    encoding: "utf8",
  }).trim();
  assert.match(
    stdout,
    /^OK: validated \d+ suite\(s\), \d+ scenario\(s\), \d+ fixture\(s\)\.$/,
  );
});

test("CLI reports exact counts for a temporary fixture directory", () => {
  const tmpDir = makeTempEvals();

  try {
    const stdout = execFileSync(process.execPath, [CHECK_SCRIPT, tmpDir], {
      encoding: "utf8",
    }).trim();
    assert.equal(
      stdout,
      "OK: validated 1 suite(s), 1 scenario(s), 1 fixture(s).",
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("ignores dot-prefixed .runs directory containing scratch output", () => {
  const tmpDir = makeTempEvals((root) => {
    const runsDir = path.join(root, ".runs", "2026-12-23");
    fs.mkdirSync(runsDir, { recursive: true });
    fs.writeFileSync(path.join(runsDir, "notes.md"), `scratch ${EM_DASH} ignore me`);
  });

  try {
    const result = validateEvals(tmpDir);
    assert.equal(result.ok, true, result.errors.join("\n"));
    assert.equal(result.suites.length, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("fails when evals/README.md contains an em dash", () => {
  const tmpDir = makeTempEvals((root) => {
    fs.writeFileSync(
      path.join(root, "README.md"),
      `# Evals\n\nNo em dashes allowed ${EM_DASH} oops.\n`,
    );
  });

  try {
    const result = validateEvals(tmpDir);
    assert.equal(result.ok, false);
    assert.ok(
      result.errors.some((e) => e.includes("evals/README.md:3: em dash")),
      `Expected em dash error, got: ${result.errors.join("; ")}`,
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("fails when rubric.md is missing required sections or contains an em dash", () => {
  const tmpDir = makeTempEvals((_root, suiteDir) => {
    fs.writeFileSync(
      path.join(suiteDir, "rubric.md"),
      `# Broken Rubric\n\n## Scoring\nContains ${EM_DASH} bad dash.\n`,
    );
  });

  try {
    const result = validateEvals(tmpDir);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((e) => e.includes("em dash")));
    assert.ok(result.errors.some((e) => e.includes('missing required section "## Checks"')));
    assert.ok(
      result.errors.some((e) =>
        e.includes('missing required section "## Model-family checks"'),
      ),
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("fails when scenarios.json is malformed JSON", () => {
  const tmpDir = makeTempEvals((_root, suiteDir) => {
    fs.writeFileSync(path.join(suiteDir, "scenarios.json"), "{ invalid json");
  });

  try {
    const result = validateEvals(tmpDir);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((e) => e.includes("invalid JSON")));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("fails when required metadata fields are missing or suite mismatches directory", () => {
  const tmpDir = makeTempEvals((_root, suiteDir) => {
    fs.writeFileSync(
      path.join(suiteDir, "scenarios.json"),
      JSON.stringify({
        schemaVersion: 2,
        suite: "wrong-name",
        skill: "",
        description: "",
        rubric: "rubric.md",
        scenarios: [
          {
            id: "dup-id",
            title: "First",
            prompt: "Run first",
            checks: ["One check"],
          },
          {
            id: "dup-id",
            title: "",
            prompt: "",
            checks: [],
          },
        ],
      }),
    );
  });

  try {
    const result = validateEvals(tmpDir);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((e) => e.includes('"schemaVersion" must be 1')));
    assert.ok(result.errors.some((e) => e.includes("must match directory name")));
    assert.ok(result.errors.some((e) => e.includes('"skill" must be')));
    assert.ok(result.errors.some((e) => e.includes("is duplicated")));
    assert.ok(result.errors.some((e) => e.includes("checks must be a non-empty array")));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("fails when a referenced fixture is missing, escapes the suite, or has invalid JSON", () => {
  const tmpDir = makeTempEvals((_root, suiteDir) => {
    fs.writeFileSync(path.join(suiteDir, "fixtures", "broken.json"), "[broken");
    fs.writeFileSync(
      path.join(suiteDir, "scenarios.json"),
      JSON.stringify({
        schemaVersion: 1,
        suite: "sample-skill",
        skill: "sample-skill",
        description: "Broken fixtures test.",
        rubric: "rubric.md",
        scenarios: [
          {
            id: "broken-fixtures",
            title: "Broken fixtures",
            prompt: "Run check",
            fixtures: [
              "fixtures/missing.diff",
              "../README.md",
              "fixtures/broken.json",
              "fixtures/input.json",
            ],
            checks: ["Has checks"],
          },
        ],
      }),
    );
  });

  try {
    const result = validateEvals(tmpDir);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((e) => e.includes('file not found: "fixtures/missing.diff"')));
    assert.ok(result.errors.some((e) => e.includes("path escapes suite directory")));
    assert.ok(result.errors.some((e) => e.includes('invalid JSON in "fixtures/broken.json"')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("fails when an unreferenced orphan fixture exists under fixtures/", () => {
  const tmpDir = makeTempEvals((_root, suiteDir) => {
    fs.writeFileSync(
      path.join(suiteDir, "fixtures", "orphan.diff"),
      "diff --git a/a b/a\n",
    );
  });

  try {
    const result = validateEvals(tmpDir);
    assert.equal(result.ok, false);
    assert.ok(
      result.errors.some((e) =>
        e.includes('unreferenced fixture file "fixtures/orphan.diff"'),
      ),
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("CLI exits non-zero when validating a broken evals directory", () => {
  const tmpDir = makeTempEvals((root) => {
    fs.unlinkSync(path.join(root, "README.md"));
  });

  try {
    assert.throws(
      () =>
        execFileSync(process.execPath, [CHECK_SCRIPT, tmpDir], {
          encoding: "utf8",
          stdio: "pipe",
        }),
      (err) => err.status === 1 && err.stderr.includes("missing required README.md"),
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("tracks outer code-fence length and allows two-dot fixture filenames inside the suite", () => {
  const tmpDir = makeTempEvals((_root, suiteDir) => {
    fs.writeFileSync(
      path.join(suiteDir, "rubric.md"),
      [
        "# Sample rubric",
        "",
        "````md",
        "```",
        "## Checks",
        "## Model-family checks",
        "```",
        "````",
      ].join("\n"),
    );
  });

  try {
    const res = validateEvals(tmpDir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes('missing required section "## Checks"')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const tmpTwoDot = makeTempEvals((_root, suiteDir) => {
    fs.writeFileSync(
      path.join(suiteDir, "fixtures", "..notes.json"),
      JSON.stringify({ ok: true }),
    );
    const scenPath = path.join(suiteDir, "scenarios.json");
    const scen = JSON.parse(fs.readFileSync(scenPath, "utf8"));
    scen.scenarios[0].fixtures.push("fixtures/..notes.json");
    fs.writeFileSync(scenPath, JSON.stringify(scen, null, 2));
  });

  try {
    const res = validateEvals(tmpTwoDot);
    assert.equal(res.ok, true, `Expected two-dot filename inside suite to pass: ${res.errors.join("; ")}`);
  } finally {
    fs.rmSync(tmpTwoDot, { recursive: true, force: true });
  }
});
