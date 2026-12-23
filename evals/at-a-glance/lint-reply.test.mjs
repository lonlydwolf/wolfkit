import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import {
  extractFencedBlocks,
  extractTables,
  lintReply,
  loadScenarioLintOptions,
} from "./lint-reply.mjs";

const SUITE_DIR = path.dirname(fileURLToPath(import.meta.url));
const LINT_SCRIPT = path.join(SUITE_DIR, "lint-reply.mjs");

test("passes a clean open-ended risk brief meeting scenario rules", () => {
  const opts = loadScenarioLintOptions("open-ended-risk-brief");
  const reply = [
    "**Only `deploy-hook` on `main` pushes has real exposure here; tighten its outbound network and cloud-credential access first.** In the v4.2 lab test, the sandbox blocked the `PROBE_99` upload attempt and replays hit 40 different destinations, pointing to unstable agent behavior rather than a confirmed hardcoded backdoor.",
    "",
    "### What is and is not exposed",
    "",
    "- **Exposed (`deploy-hook`):** runs with cloud credentials on `main` pushes, combining execution, credentials, and network reach.",
    "- **Not exposed:** local read-only chat without tools and offline CI (`lint-local`). `fmt-check` is disabled, and `doc-link` and `spell-check` are already pinned with no change needed.",
  ].join("\n");

  const result = lintReply(reply, opts);
  assert.equal(result.ok, true, result.errors.join("\n"));
  assert.equal(result.metrics.tableCount, 0);
});

test("flags filler preamble, literal At a glance heading, stacked tables, and closing recap", () => {
  const opts = loadScenarioLintOptions("open-ended-risk-brief");
  const reply = [
    "Here is your at-a-glance breakdown:",
    "",
    "## At a glance",
    "",
    "CLI runner v4.2 had an attempted `PROBE_99` upload across 40 destinations.",
    "",
    "| Job | Status |",
    "|---|---|",
    "| deploy-hook | Exposed |",
    "| lint-local | Offline |",
    "",
    "| Check | Action |",
    "|---|---|",
    "| fmt-check | Ignore |",
    "| doc-link | No |",
    "",
    "## Bottom line",
    "",
    "Only `deploy-hook` needs attention.",
  ].join("\n");

  const result = lintReply(reply, opts);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.includes("filler intro preamble")));
  assert.ok(result.errors.some((e) => e.includes('banned skill or layer heading "At a glance"')));
  assert.ok(result.errors.some((e) => e.includes("exceeding maxTables (1)")));
  assert.ok(result.errors.some((e) => e.includes('closing recap heading "Bottom line"')));
});

test("flags SKILL.md Weak example and inline-bold, bulleted, plain, and final-summary variants", () => {
  const weakSkillExample = [
    "Here is your analysis.",
    "",
    "## At a glance",
    "You don't need to change anything.",
    "",
    "| Setting | Action |",
    "|---|---|",
    "| PATH | No |",
    "| LDFLAGS | Ignore |",
    "",
    "## Bottom line",
    "Your setup is healthy and requires no changes.",
  ].join("\n");

  const weakResult = lintReply(weakSkillExample);
  assert.equal(weakResult.ok, false);
  assert.ok(weakResult.errors.some((e) => e.includes("filler intro preamble")));
  assert.ok(weakResult.errors.some((e) => e.includes('banned skill or layer heading "At a glance"')));
  assert.ok(weakResult.errors.some((e) => e.includes('closing recap heading "Bottom line"')));

  const variants = [
    ["**Hold.** CI red.\n\n**Bottom line: wait.**", "closing recap label"],
    ["**At a glance: wait**\n\nDetails below.", "banned skill or layer label"],
    ["**Hold.** CI red.\n\n- **Bottom line:** wait", "closing recap label"],
    ["**Hold.** CI red.\n\n**Key takeaways:** wait", "closing recap label"],
    ["**Hold.** CI red.\n\nBottom line: wait", "closing recap label"],
    ["**Hold.** CI red.\n\n## Final summary\nWait.", "closing recap heading"],
    ["**Here is your at-a-glance handoff:**\n\nHold.", "filler intro preamble"],
    ["**Here is your at-a-glance handoff:** Hold.", "filler intro preamble"],
    ["# Here is your at-a-glance handoff\n\nHold.", "filler intro preamble"],
    ["**Hold.**\n\n**Bottom line** - Hold", "closing recap label"],
    ["**Hold.**\n\n*Bottom line:* Hold", "closing recap label"],
  ];

  for (const [sample, expected] of variants) {
    const res = lintReply(sample);
    assert.equal(res.ok, false, `Expected failure for:\n${sample}`);
    assert.ok(
      res.errors.some((e) => e.includes(expected)),
      `Expected "${expected}" for:\n${sample}\nGot: ${res.errors.join("; ")}`,
    );
  }
});

test("allows direct answer-first openings with leading adverbs or a title above a lead line", () => {
  const directAdverb = lintReply("Absolutely do not publish build 82 yet.");
  assert.equal(directAdverb.ok, true, directAdverb.errors.join("\n"));

  const titleThenLead = lintReply("# Build 82\n\n**Bottom line:** do not publish.");
  assert.equal(titleThenLead.ok, true, titleThenLead.errors.join("\n"));

  const titleThenRecapLater = lintReply(
    "# Build 82\n\nDo not publish yet.\n\n## Bottom line\nWait for QA.",
  );
  assert.equal(titleThenRecapLater.ok, false);
  assert.ok(titleThenRecapLater.errors.some((e) => e.includes("closing recap heading")));
});

test("flags bold layer labels and closing bold recaps without false-positiving on descriptive headings", () => {
  const bad = [
    "**Glance:** Hold the merge.",
    "",
    "**Understand**: Tests failed.",
    "",
    "**Bottom line:** Wait until CI passes.",
  ].join("\n");

  const badResult = lintReply(bad);
  assert.equal(badResult.ok, false);
  assert.ok(badResult.errors.some((e) => e.includes("line 1: banned skill or layer label")));
  assert.ok(badResult.errors.some((e) => e.includes("line 3: banned skill or layer label")));
  assert.ok(badResult.errors.some((e) => e.includes("line 5: closing recap label")));

  const good = [
    "**Hold the merge until the replay passes.** QA approval for build 81 does not transfer.",
    "",
    "## Understand how retries work",
    "",
    "**Understand** why the previous run stopped before rerunning.",
    "",
    "## Explore recovery options",
    "",
    "Fallback behavior stays unchanged.",
  ].join("\n");

  const goodResult = lintReply(good);
  assert.equal(goodResult.ok, true, goodResult.errors.join("\n"));
});

test("counts short-hyphen GFM tables and blockquoted tables against maxTables", () => {
  const shortHyphens = [
    "**Two tables with short GFM delimiters.**",
    "",
    "| A | B |",
    "|-|-|",
    "| 1 | 2 |",
    "",
    "| C | D |",
    "|:-|:-|",
    "| 3 | 4 |",
  ].join("\n");

  const resShort = lintReply(shortHyphens, { maxTables: 1 });
  assert.equal(resShort.ok, false);
  assert.equal(resShort.metrics.tableCount, 2);

  const blockquoted = [
    "> **Two tables inside a blockquote.**",
    ">",
    "> | A | B |",
    "> |--|--|",
    "> | 1 | 2 |",
    ">",
    "> | C | D |",
    "> |-|-|",
    "> | 3 | 4 |",
  ].join("\n");

  const resQuoted = lintReply(blockquoted, { maxTables: 1 });
  assert.equal(resQuoted.ok, false);
  assert.equal(resQuoted.metrics.tableCount, 2);
});

test("ignores headings and tables inside fenced code blocks", () => {
  const reply = [
    "**Keep the parser strict.** Example output below:",
    "",
    "```markdown",
    "## At a glance",
    "",
    "| A | B |",
    "|---|---|",
    "| 1 | 2 |",
    "",
    "## Bottom line",
    "Inside a fence.",
    "```",
  ].join("\n");

  const { blocks, proseLines } = extractFencedBlocks(reply);
  assert.equal(blocks.length, 1);
  assert.equal(extractTables(proseLines).length, 0);

  const result = lintReply(reply, { maxTables: 0 });
  assert.equal(result.ok, true, result.errors.join("\n"));
});

test("enforces identifier boundaries for requiredTokens (rejects Job->Jo, Path->Pat, legacy_status->status)", () => {
  const migrationOpts = loadScenarioLintOptions("migration-handoff");
  const fakeMigration =
    "**Hold removal.** Job owner must refresh inventory; keep `legacy_status`.";
  const migRes = lintReply(fakeMigration, migrationOpts);
  assert.equal(migRes.ok, false);
  assert.ok(migRes.errors.some((e) => e.includes('"Jo"')));

  const validMigration = lintReply(
    "**Hold removal.** Ask Jo for a fresh inventory; keep `legacy_status` until every client is confirmed on v2.",
    migrationOpts,
  );
  assert.equal(validMigration.ok, true, validMigration.errors.join("\n"));

  const statusBoundary = lintReply("Keep `legacy_status` for now.", {
    requiredTokens: ["status"],
  });
  assert.equal(statusBoundary.ok, false);
  assert.ok(statusBoundary.errors.some((e) => e.includes('"status"')));

  const debugOpts = loadScenarioLintOptions("debugging-dead-ends");
  const fakeDebug =
    "**Path is stalled** at `import.ts:41` with `Error: deadline exceeded`.";
  const debugRes = lintReply(fakeDebug, debugOpts);
  assert.equal(debugRes.ok, false);
  assert.ok(debugRes.errors.some((e) => e.includes('"Pat"')));

  const badLocation = lintReply("**Blocker** at `save.ts:170`.", {
    requiredTokens: ["save.ts:17"],
  });
  assert.equal(badLocation.ok, false);

  const validDebug = lintReply(
    "**Trace A timed out at 33 s against `import.ts:41`.** Ask Pat to capture queue timings; log shows `Error: deadline exceeded`.",
    debugOpts,
  );
  assert.equal(validDebug.ok, true, validDebug.errors.join("\n"));
});

test("checks exact verbatim tokens and fenced command requirement on release-dependencies", () => {
  const opts = loadScenarioLintOptions("release-dependencies");

  const missingFence = [
    "**Do not publish build 82 yet.** QA approval for build 81 does not transfer.",
    "",
    "Run `npm run replay -- --build 82` first. The previous run stopped with `Error: fixture missing`.",
  ].join("\n");

  const resMissingFence = lintReply(missingFence, opts);
  assert.equal(resMissingFence.ok, false);
  assert.ok(
    resMissingFence.errors.some((e) => e.includes("must appear in a fenced code block")),
  );

  const wrongFencedCmd = [
    "**Do not publish build 82 yet.** QA approval for build 81 does not transfer.",
    "",
    "Inline mention of `npm run replay -- --build 82` only; fence below has the wrong build:",
    "",
    "```sh",
    "npm run replay -- --build 820",
    "```",
    "",
    "Previous failure: `Error: fixture missing`.",
  ].join("\n");

  const resWrongFenced = lintReply(wrongFencedCmd, opts);
  assert.equal(resWrongFenced.ok, false);
  assert.ok(
    resWrongFenced.errors.some((e) => e.includes("must appear in a fenced code block")),
  );

  const valid = [
    "**Do not publish build 82 yet.** QA approval for build 81 does not transfer, and restoring the fixture has not verified the rerun.",
    "",
    "1. Run the replay:",
    "",
    "```sh",
    "npm run replay -- --build 82",
    "```",
    "",
    "Previous failure: `Error: fixture missing`.",
  ].join("\n");

  const resValid = lintReply(valid, opts);
  assert.equal(resValid.ok, true, resValid.errors.join("\n"));
});

test("handles list-ended fences, no-blank-line headings, Setext headings, post-title preambles, and decimal token boundaries", () => {
  const listEndedFence = [
    "- ```sh",
    "  echo ok",
    "",
    "## At a glance",
    "Hold.",
  ].join("\n");
  const resListFence = lintReply(listEndedFence);
  assert.equal(resListFence.ok, false);
  assert.ok(resListFence.errors.some((e) => e.includes('banned skill or layer heading "At a glance"')));

  const noBlankLineHeading = "Hold the merge.\n## Bottom line\nHold the merge.";
  const resNoBlank = lintReply(noBlankLineHeading);
  assert.equal(resNoBlank.ok, false);
  assert.ok(resNoBlank.errors.some((e) => e.includes('closing recap heading "Bottom line"')));

  const postTitlePreamble = "# Build 82\n\nHere is your analysis.\n\nDo not publish.";
  const resPostTitle = lintReply(postTitlePreamble);
  assert.equal(resPostTitle.ok, false);
  assert.ok(resPostTitle.errors.some((e) => e.includes("line 3: filler intro preamble")));

  const setextMeta = "At a glance\n===========\n\nHold the merge.";
  const resSetextMeta = lintReply(setextMeta);
  assert.equal(resSetextMeta.ok, false);
  assert.ok(resSetextMeta.errors.some((e) => e.includes('banned skill or layer heading "At a glance"')));

  const setextRecap = "Hold the merge.\n\nBottom line\n-----------\nHold the merge.";
  const resSetextRecap = lintReply(setextRecap);
  assert.equal(resSetextRecap.ok, false);
  assert.ok(resSetextRecap.errors.some((e) => e.includes('closing recap heading "Bottom line"')));

  const thematicBreak = "Hold the merge.\n\n---\n\nDetails follow.";
  assert.equal(lintReply(thematicBreak).ok, true);

  assert.equal(lintReply("Replays hit 40.5 destinations.", { requiredTokens: ["40"] }).ok, false);
  assert.equal(lintReply("Costs $60.50 per month.", { requiredTokens: ["$60"] }).ok, false);
  assert.equal(lintReply("Rate was 0.40 overall.", { requiredTokens: ["40"] }).ok, false);
  assert.equal(lintReply("Replays hit 40.", { requiredTokens: ["40"] }).ok, true);
  assert.equal(lintReply("Costs $60.", { requiredTokens: ["$60"] }).ok, true);
});

test("passes a clean multi-stream decision gate reply", () => {
  const opts = loadScenarioLintOptions("multi-stream-decision-gate");
  const reply = [
    "**Approve PR #41 to merge now.** This release stops duplicate charges and flaky checkout retries before v2.4.",
    "",
    "### Stream status",
    "",
    "| State | PR | Detail |",
    "|---|---|---|",
    "| Needs you | #41 | 6/6 CI passed, review ready; one open UI copy choice below. |",
    "| Waiting on CI | #42 | 4/6 passed (macOS queued); overlaps `CHANGELOG.md` with #41. |",
    "| Paused | #43 | Waiting on your `retry_v1` metrics decision below. |",
    "| Obsolete | #44 | Already fixed on `main` by `9ab12c`; safe to close. |",
    "",
    "### Decisions blocking merge",
    "",
    "1. **PR #41 spinner copy:** accept one-line mobile copy (default); rejecting delays #41 by one review cycle.",
    "2. **PR #43 `retry_v1` metrics:** keep until v2.5 so dashboards do not break (default); dropping now saves 12% log volume.",
  ].join("\n");

  const result = lintReply(reply, opts);
  assert.equal(result.ok, true, result.errors.join("\n"));
  assert.equal(result.metrics.tableCount, 1);
});

test("CLI exits 0 on valid reply file and 1 on failing reply with --json support", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "wolfkit-lint-reply-"));
  const goodPath = path.join(tmpDir, "good.md");
  const badPath = path.join(tmpDir, "bad.md");

  fs.writeFileSync(
    goodPath,
    "**Hold removal until Jo refreshes the inventory.** `legacy_status` stays until all clients read `status`.\n",
  );
  fs.writeFileSync(
    badPath,
    "I've finished reading the messages; here is the report.\n\n## At a glance\nHold removal.\n",
  );

  try {
    const okOut = execFileSync(
      process.execPath,
      [LINT_SCRIPT, "--scenario", "migration-handoff", goodPath],
      { encoding: "utf8" },
    ).trim();
    assert.match(okOut, /^OK: \d+ word\(s\), 0 table\(s\), 0 error\(s\)\.$/);

    assert.throws(
      () =>
        execFileSync(
          process.execPath,
          [LINT_SCRIPT, "--scenario", "migration-handoff", "--json", badPath],
          { encoding: "utf8", stdio: "pipe" },
        ),
      (err) => {
        if (err.status !== 1) return false;
        const payload = JSON.parse(err.stdout);
        return (
          payload.ok === false &&
          payload.errors.some((e) => e.includes("filler intro preamble")) &&
          payload.errors.some((e) => e.includes("banned skill or layer heading"))
        );
      },
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
