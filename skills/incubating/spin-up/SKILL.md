---
name: spin-up
description: Prepare self-contained single-author briefs with explicit file fences, confirmed model and review settings, and phase-gated handoff contracts for worker threads.
disable-model-invocation: true
---

Turn settled work into self-contained, non-overlapping assignments so isolated worker threads finish cleanly without merge collisions, mid-flight overrides, or unrequested pushes.

## Authority

- If the user asked only to draft briefs, return the briefs and launch nothing.
- If the user asked to launch workers, confirm missing preferences and file fences first, then launch. Never let a worker merge its own pull request.
- Keep personal model rosters and machine specs out of this skill; take them from the user's request or repository instructions.

## 1. Confirm preferences and file fences before launching

Before writing or launching worker briefs, settle two things that cause costly mid-flight interrupts:

1. **Missing execution preferences:** Never guess an implementing model, reviewer model, provider account, effort level, or whether workers may push/open PRs. If the user left any of those unspecified (or earlier defaults may be stale) and they affect the delegation, ask one short confirmation question before launching.
2. **Non-overlapping file ownership (for 2+ parallel workers):** Map which files each slice touches. Give every worker explicit **owned paths** and **do-not-touch paths**. Any shared file needed by multiple slices (such as a root manifest, CI workflow, changelog, or top-level README) gets either one designated owner or is explicitly deferred to the post-worker integration step, never assigned to two parallel workers.

## 2. Write each brief with six self-contained blocks

A fresh worker thread sees zero parent conversation history. Fill every block concisely for each worker:

1. **Outcome and scope fence:** concrete deliverables, owned paths, explicit `Do NOT touch` paths, and the rule to report out-of-scope bugs as follow-ups rather than fixing them silently.
2. **Minimal context and settled decisions:** only the files, baseline commands, and locked decisions this slice needs. When asking for a fresh design or alternative exploration, explicitly withhold rejected drafts so you do not anchor the worker.
3. **VCS, workspace, and authority lock:** working directory, base revision, and branch or bookmark name. State clearly whether the worker must stay local (no push, no PR creation, no merge, no remote mutations) or owns PR drafting/watching (still never merging itself). In a shared multi-workspace Jujutsu (`jj`) repo, warn the worker to target only `@` or explicit change IDs it created, never broad `mine()` or `empty()` revsets, and not to run global `jj undo` or `jj git fetch`.
4. **Verification and shared-machine rules:** demonstrate the failure before fixing where feasible, run focused checks while iterating and full checks on the final head, never retry flaky failures to green, and serialize heavy suites if multiple workers share one machine.
5. **Escalation vs. autonomy:** resolve routine engineering details independently; pause only the blocked part and escalate product, architecture, or scope decisions with observed evidence, options, and one recommendation.
6. **Review and handoff contract:** pass confirmed factual metadata (implementing model name, coordinator, reviewer model/account/effort if review is requested, requester handle, app name) without hard-coding reminders for unrelated skills. When parallel workers depend on a sibling worker's interface or an active specialist (such as a designer), include their thread IDs for direct technical or spec handovers while keeping product, scope, and approved-design changes routed to the coordinator. Never delegate a manual-only skill (`disable-model-invocation: true`, such as `request-review`) by naming it in plain prose or placing `/skill` mid-brief, and never put a late-stage manual skill in an initial implementation launch brief (turn-1 triggers are only for skills that apply from turn 1). Require workers to stop and report back to the coordinator at each phase gate (implementation done, review done, or blocked) with: branch/bookmark, pinned `base..head` SHA, files changed, checks run and results (plus anything not checked), intentional choices, review verdict/fixes, and any cross-branch integration glue or open risks.

## 3. Monitor phase handbacks and trigger manual-only skills

- **Wake on worker handbacks, not tight polling:** Prefer event-driven phase reports from each worker back to the coordinator thread (plus launch completion notifications when available), with at most a coarse backup check on long multi-stage runs so timer churn does not exhaust usage limits. On hosts without cross-thread messaging, have the worker end its turn cleanly for the coordinator or user to pick up.
- **Trigger late-stage manual skills just in time:** Once a worker reports passing checks with its pinned `base..head` and intentional choices, send a dedicated follow-up turn to that worker beginning at **character 0** with the target host's native skill trigger plus confirmed reviewer settings (or run the review from the coordinator thread if the host lacks cross-thread messaging or a combined cross-worker review is needed).
- **Host-mechanics note:** Character-0 placement matters because Claude Code and Antigravity ignore mid-message `/skill` triggers (`/request-review` works at character 0 on Claude Code, Cursor, and Antigravity; `$request-review` on Codex; `/skill:request-review` on Pi). In T3 Code, rely on explicit worker-to-coordinator `t3_thread_send` reports rather than `notifyOnCompletion` alone (which fires once on a thread's first run and is consumed by restarts) or frequent `schedule_task` loops, and send manual-skill follow-up turns with `mode: "queue"` so they always start a new turn instead of steering a worker turn that is still finishing.

## Weak vs. Better

**Example 1: Loose parallel launch vs. fenced briefs with confirmed settings**

Weak:
> Spin up two threads: Thread A builds `scripts/check.mjs` and CI, Thread B builds `evals/` and wires it into CI. Have both get a review from Astra before finishing. (Assumed reviewer without asking; both threads edit `.github/workflows/check.yml` and collide.)

Better:
> Before launching both threads, confirm two defaults: (1) implementing and reviewer model/account/effort, and (2) keep both branches local (no push or PR) until combined.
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

**Example 3: Plain-prose manual skill + timer polling vs. phase-gated character-0 follow-up**

Weak:
> In Block 6 of the billing webhook worker's launch brief: "When done, follow the `request-review` skill with Model C." Then rely on a one-shot completion alert plus a 15-minute polling timer. (Worker cannot invoke manual-only `request-review` via `Skill` and searches `SKILL.md` on disk; restart burns the one-shot alert and timer churn drains quota.)

Better:
> - **Block 6 (launch brief):** Stop after full checks pass on `services/billing/**` and message the coordinator thread with `base..head` SHA, checks run vs. not checked, and intentional choices. Do not start the review from this brief.
> - **Coordinator follow-up turn (after green checks):** Send a dedicated follow-up message to the worker starting at character 0 with the target host's native trigger (for example `/request-review` on Claude Code, Cursor, or Antigravity; `$request-review` on Codex) plus the confirmed reviewer model/account/effort.
