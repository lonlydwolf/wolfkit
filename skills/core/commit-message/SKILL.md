---
name: commit-message
description: "Use before running `git commit` or `git commit --amend`, and when drafting or revising a commit message from a diff outside Jujutsu (jj). Governs commit splits, title style, and `Model:` trailers. In a repository with `.jj`, use `jj-commit-message` instead."
---

Write the message for one commit so that someone reading the history later can tell what it changed and why. If the repository uses Jujutsu (`.jj`), use [jj-commit-message](../jj-commit-message/SKILL.md) instead.

## When to commit

During implementation, commit each coherent change once its focused checks pass, before moving to unrelated work. A useful stopping point is a change someone could review or revert on its own. Keep a fix with its regression test and any edits needed to keep the build working. Avoid arbitrary file counts, line limits, or timers.

Inspect the diff before each commit and stage only your work. If the working tree mixes independent changes, separate your own edits into coherent commits when safe and check each result. Preserve unrelated edits. For a message-only request, leave history and the index untouched and suggest a useful split in your reply if needed.

## What to work from

- **The diff.** If the request supplies a diff (pasted or on standard input), work from that alone: you may have no tools. Otherwise read the staged diff with `git diff --cached` (or `git show <commit>` when revising an existing commit). Write from the diff, not from your memory of the session.
- **The convention.** Follow the recent titles in the repository: the type and scope format, the tense, and the length. If they were not supplied, read them with `git log -n 12 --format=%s`.
- **The reason.** Look for it in the request, in what the user said, and in any existing commit message or author notes. If you cannot find it and the diff does not show it, leave the body out. Never invent a reason.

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

- **Committing during implementation.** When the task includes committing, pass the message non-interactively with `git commit -m ...` (or `-F`) and omit host-default `--trailer "Co-authored-by: ..."` flags. Verify with `git status` and `git log -1` and continue the task. A request for message text alone does not authorize a commit. Leave pushing to a separate request.
- **Drafting from a supplied diff or asked only for text.** Output only the commit message, with no preface, code fences, or explanation. If a split suggestion or missing reason must be flagged to the author, place it on lines prefixed with Git's configured `core.commentChar` (default `#`, followed by a space) when drafting for `git commit --edit` (or omit author-only remarks from a raw draft when Git config is unavailable), or note it in your reply only when raw message text alone was not requested.
- **Updating an existing commit message.** Only amend an unpublished commit when explicitly asked (`git commit --amend --only -m ...` so staged files are not silently folded in), show the result, and do not push.
