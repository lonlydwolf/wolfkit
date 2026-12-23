---
name: jj-commit-message
description: "Use before running `jj commit`, `jj describe`, or `jj squash` with a message in a Jujutsu (jj) repository, and when drafting or revising a jj change description from a diff. Governs commit splits, JJ safety rails, title style, and `Model:` trailers."
---

Write the description for one jj change so that someone reading the history later can tell what it changed and why. This skill extends [commit-message](../commit-message/SKILL.md) with Jujutsu-specific rules and keeps the shared Title, Body, and Attribution sections inline so headless callers (such as `claude -p --tools ""`) and standalone installs work without reading another file. Outside a `.jj` repository, use `commit-message` instead.

## When to commit

During implementation, commit each coherent change once its focused checks pass, before moving to unrelated work. A useful stopping point is a change someone could review or revert on its own. Keep a fix with its regression test and any edits needed to keep the build working. Avoid arbitrary file counts, line limits, or timers.

Inspect the diff before each commit. Include only your work. If the diff already mixes independent changes, separate your own edits when safe and check each result. Preserve unrelated edits. For a description-only request, leave history alone and suggest a useful split in a `JJ:` note if needed.

In a Jujutsu repository (especially with multiple workspaces), target only `@` or explicit change IDs you created when splitting, squashing, rebasing, or abandoning, and verify both the source and destination belong to your own work before squashing (including the default parent destination of `jj squash`). Never pass broad revsets such as `mine()` or `empty()` to destructive commands because all workspaces share the same author. Leave a clean empty `@` above your committed work so later edits are not auto-snapshotted into a finished commit.

## What to work from

- **The diff.** If the request comes with a diff, pasted or on standard input, work from that alone: you may have no tools. Otherwise resolve the target revision to one unique, non-divergent `change_id` first (refusing zero, multiple, or divergent matches), then read it with `jj diff -r 'change_id(<id>)' --git`. The revision is `@` unless the user names another. Write from the diff, not from your memory of the session.
- **The convention.** Follow the recent titles in the repository: the type and scope format, the tense, and the length. If they were not supplied, read them with `jj log`.
- **The reason.** Look for it in the request, in what the user said, and in the description the change already has, which may hold the author's notes. If you cannot find it and the diff does not show it, leave the body out. Never invent a reason.

## Title

- Follow the repository's convention. If it has none, use `type(scope): summary`.
- Say what changes for someone who uses or reads the code, not which lines moved.
- Imperative mood, no trailing period, about 72 characters or fewer.

Weak: `fix: update inspect.go and tests`
Better: `fix(inspect): reject URLs whose scheme is not exactly https`

## Body

Leave the body out when the title and the diff already say everything. Otherwise write, in a few short sentences or bullets:

- why the change was needed;
- anything a reader would not expect: a trade-off, something deliberately left undone, or an effect on people who already use the code.

Do not list files, restate the title, or describe the diff line by line.

Weak (pads an obvious fix and lists files):
> Updated `src/config/port.ts` and `src/config/port.test.ts` to validate port numbers and add boundary test cases.

Better (omits the body on obvious fixes, or explains non-obvious constraints and trade-offs):
> Upstream rate-limits callers at 5 concurrent requests per token, which triggered 429 bursts during nightly imports. Capping in-flight work at 4 avoids retries at the cost of slower wall-clock time on large batches; adaptive backoff is deferred to a follow-up.

## Attribution

For agent-authored changes, leave a blank line before the final trailer block and end with `Model: <model name>` for each distinct implementing model, one per line. Use `Model: <model name>` instead of a host's default `Co-Authored-By:` trailer (such as Claude's `Co-Authored-By: Claude ...` or Cursor's `--trailer "Co-authored-by: ..."`), even when older commits in `git log` or `jj log` still carry `Co-Authored-By:` trailers. Only use an agent `Co-Authored-By:` trailer if the repository's own `CONTRIBUTING.md`, `AGENTS.md`, or the user explicitly requires it.

Keep existing human credits (`Co-Authored-By: Name <email>` for real human collaborators). Reuse confirmed `Model:` trailers when revising a message and avoid duplicates.

Use the exact names reported for the implementation work in the session, handoff, or requester's instructions. Credit a coordinator, reviewer, or message writer only if it also wrote part of the change. A pasted diff alone cannot identify its author. For human-only work or unknown authorship, add no `Model:` trailer. Never guess from the provider or substitute the current model just because it is writing the message.

Do not append a generated-by footer, a tool name, or a session link.

Weak:
```text
fix(watch-order): label low-reach films by measured list share

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

Better:
```text
fix(watch-order): label low-reach films by measured list share

Model: Claude Opus 5.5
```

## Output

- **Committing during implementation.** When the task includes committing, pass the description non-interactively with `jj commit -m ...`. When combining changes with `jj squash` (after verifying both source and destination are your own changes), pass `-m ...` with a combined description whenever the source holds human credits, `Model:` trailers, or context absent from the destination; use `-u` (`--use-destination-message`) only when no source-only information needs to be kept so JJ never hangs waiting on an interactive editor. Verify the result and empty `@` with `jj status` and continue the task. A request for message text alone does not authorize a commit. Leave pushing to a separate request.
- **Drafting from a supplied diff or asked only for text.** Output only the description, with no preface, code fences, or explanation. Put anything meant for the author and not for the history, such as a split suggestion or a missing reason, on lines that start with `JJ:` after the description (and after any final trailers). jj removes those lines when the description is saved from the editor.
- **Updating an existing description.** Resolve `<revision>` to one unique, non-divergent `change_id` first, set it non-interactively with `jj describe -r 'change_id(<id>)' -m ...` (or `--stdin`), verify the result with `jj log -r 'change_id(<id>)'` (stopping and reporting if divergence appears), and say any author-only remarks in your reply instead of using `JJ:` lines. Do not push.
