---
name: spin-up
description: Prepare self-contained single-author briefs with explicit file fences, confirmed review settings, and handoff contracts before delegating tasks to worker threads.
disable-model-invocation: true
---

Turn settled work into self-contained, non-overlapping assignments so isolated worker threads finish cleanly without merge collisions, mid-flight overrides, or unrequested pushes.

## Authority

- If the user asked only to draft briefs, return the briefs and launch nothing.
- If the user asked to launch workers, confirm missing preferences and file fences first, then launch. Never let a worker merge its own pull request.
- Keep personal model rosters and machine specs out of this skill; take them from the user's request or repository instructions.

## 1. Confirm preferences and file fences before launching

Before writing or launching worker briefs, settle two things that cause costly mid-flight interrupts:

1. **Missing execution preferences:** Never guess a reviewer model, provider account, effort level, or whether workers may push/open PRs. If the user left any of those unspecified and they affect the delegation, ask one short confirmation question before launching.
2. **Non-overlapping file ownership (for 2+ parallel workers):** Map which files each slice touches. Give every worker explicit **owned paths** and **do-not-touch paths**. Any shared file needed by multiple slices (such as a root manifest, CI workflow, changelog, or top-level README) gets either one designated owner or is explicitly deferred to the post-worker integration step, never assigned to two parallel workers.

## 2. Write each brief with six self-contained blocks

A fresh worker thread sees zero parent conversation history. Fill every block concisely for each worker:

1. **Outcome and scope fence:** concrete deliverables, owned paths, explicit `Do NOT touch` paths, and the rule to report out-of-scope bugs as follow-ups rather than fixing them silently.
2. **Minimal context and settled decisions:** only the files, baseline commands, and locked decisions this slice needs. When asking for a fresh design or alternative exploration, explicitly withhold rejected drafts so you do not anchor the worker.
3. **VCS, workspace, and authority lock:** working directory, base revision, and branch or bookmark name. State clearly whether the worker must stay local (no push, no PR creation, no merge, no remote mutations) or owns PR drafting/watching (still never merging itself). In a shared multi-workspace Jujutsu (`jj`) repo, warn the worker to target only `@` or explicit change IDs it created, never broad `mine()` or `empty()` revsets, and not to run global `jj undo` or `jj git fetch`.
4. **Verification and shared-machine rules:** demonstrate the failure before fixing where feasible, run focused checks while iterating and full checks on the final head, never retry flaky failures to green, and serialize heavy suites if multiple workers share one machine.
5. **Escalation vs. autonomy:** resolve routine engineering details independently; pause only the blocked part and escalate product, architecture, or scope decisions with observed evidence, options, and one recommendation.
6. **Review and handoff contract:** pass confirmed factual metadata (implementing model name, coordinator, reviewer model/account/effort if review is requested, requester handle, app name) without hard-coding reminders for unrelated skills. Require a crisp return report containing: branch/bookmark, head SHA, files changed, checks run and results (plus anything not checked), review verdict/fixes, and any cross-branch integration glue or open risks.

## Weak vs. Better

**Example 1: Loose parallel launch vs. fenced briefs with confirmed settings**

Weak:
> Spin up two threads: Thread A builds `scripts/check.mjs` and CI, Thread B builds `evals/` and wires it into CI. Have both get a review from Astra before finishing. (Assumed reviewer without asking; both threads edit `.github/workflows/check.yml` and collide.)

Better:
> Before launching both threads, confirm two defaults: (1) reviewer model/account/effort, and (2) keep both branches local (no push or PR) until combined.
>
> - **Worker A (`feat/foundation`):** owns `scripts/**`, `.github/workflows/check.yml`, root docs. **Do NOT touch** `evals/**`. No push or PR.
> - **Worker B (`feat/evals`):** owns `evals/**` only. **Do NOT touch** `scripts/**`, `.github/**`, or root docs; report exact CI commands for the integration pass. No push or PR.

**Example 2: Bloated history dump vs. compact six-block brief with fresh-take hygiene**

Weak:
> Here are 4 rejected drafts and our whole chat log. Make something better, push a branch, and merge it once tests pass.

Better:
> - **Outcome & fence:** Produce 3 distinct monochrome icon directions matching `docs/brand-constraints.md` inside `/tmp/icon-concepts/` (outside the repo). **Do NOT touch** tracked files under `src/` or `assets/`; report any spec gaps as follow-ups.
> - **Context:** Read only `docs/brand-constraints.md`; rejected earlier drafts are intentionally withheld so this exploration stays fresh.
> - **VCS & authority:** Work in `build/.jj-workspaces/icon-fresh` off `main@origin` (`594db50f`, bookmark `exp/icon-fresh`). Stay local only (no push, PR, or merge). In this shared JJ repo, touch only `@` or your own change IDs (never `mine()`/`empty()` revsets, `jj undo`, or `jj git fetch`).
> - **Verification:** Render each icon at 16px, 32px, and 128px and verify SVG validity; avoid overlapping heavy browser suites if sibling workspaces are active.
> - **Escalation:** Choose visual proportions independently; pause and escalate only if `docs/brand-constraints.md` contradicts itself.
> - **Review & return:** No code review yet until one direction is picked (author: Model A, coordinator: Model B, requester: `@owner`, app: T3 Code). Return bookmark/head SHA, artifact paths, checks run vs. not checked, trade-off table, and open spec questions.
