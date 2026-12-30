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

## 1. Confirm preferences, slice sizing, and file fences before launching

Before writing or launching worker briefs, settle three things that cause costly mid-flight interrupts:

1. **Missing execution preferences:** Never guess an implementing model, reviewer model, provider account, effort level, or whether workers may push/open PRs. If the user left any of those unspecified (or earlier defaults may be stale) and they affect the delegation, ask one short confirmation question before launching.
2. **Smart-zone slice sizing:** Keep each worker ticket sized to stay inside the model's smart zone (roughly <=150K tokens end-to-end) rather than bundling sprawling multi-concern work into one long worker context.
3. **Non-overlapping file ownership (for 2+ parallel workers):** Map which files each slice touches. Give every worker explicit **owned paths** and **do-not-touch paths**. Any shared file needed by multiple slices (such as a root manifest, CI workflow, changelog, or top-level README) gets either one designated owner or is explicitly deferred to the post-worker integration step, never assigned to two parallel workers.

## 2. Write each brief with six self-contained blocks

A fresh worker thread sees zero parent conversation history. Fill every block concisely for each worker:

1. **Outcome and scope fence:** concrete deliverables, owned paths, explicit `Do NOT touch` paths, and the rule to report out-of-scope bugs as follow-ups rather than fixing them silently.
2. **Minimal context and settled decisions:** only the files, baseline commands, and locked decisions this slice needs. When asking for a fresh design or alternative exploration, explicitly withhold rejected drafts so you do not anchor the worker.
3. **VCS, workspace, issue linking, and authority lock:** working directory, base revision, and branch or bookmark name. When working from tracked issues, instruct the worker to link its assigned issue(s) to its thread on turn 1 (if the host supports issue linking) and include the issue reference in its handback. State clearly whether the worker must stay local (no push, no PR creation, no merge, no remote mutations) or owns PR drafting/watching (still never merging itself). In a shared multi-workspace Jujutsu (`jj`) repo, warn the worker to target only `@` or explicit change IDs it created, never broad `mine()` or `empty()` revsets, and not to run global `jj undo` or `jj git fetch`.
4. **Verification and shared-host isolation:** demonstrate the failure before fixing where feasible, run focused checks while iterating and full checks on the final head, and never retry flaky failures to green. Keep isolation rules setup-agnostic: never let parallel workers share a mutable checkout, serialize heavy suites when host resources actually contend, timebox non-blocking benchmarks under shared locks, and require tree or commit checksum verification when moving unpushed diffs across machines.
5. **Escalation vs. autonomy:** resolve routine engineering details independently; pause only the blocked part and escalate product, architecture, or scope decisions with observed evidence, options, and one recommendation.
6. **Review budget and handoff contract:** pass confirmed factual metadata (implementing model name, coordinator, reviewer model/account/effort if review is requested, requester handle, app name) without hard-coding reminders for unrelated skills. When parallel workers depend on a sibling worker's interface or an active specialist (such as a designer), include their thread IDs for direct technical or spec handovers while keeping product, scope, and approved-design changes routed to the coordinator. **Default to one review per change:** either each worker runs `request-review` on its own branch after checks pass, or the coordinator runs one combined review when branches tightly interact (run both only for high-risk work). Because `request-review` is model-invocable on explicit request, a worker brief may instruct the worker to run `request-review` once its final checks pass (or stop first if the coordinator wants to inspect checks before review). For any **manual-only skill** (`disable-model-invocation: true`), never rely on plain-prose delegation inside a launch brief; send a dedicated follow-up turn using the target host's native trigger once the prerequisite gate passes. Stop gates depend on review ownership: when the brief assigns worker-owned review, proceed directly to `request-review` once final checks pass and stop at `review done` (or `blocked`); when review is coordinator-owned or the coordinator explicitly requests pre-review inspection, stop at `implementation done` (or `blocked`) before any review or late-stage manual skill. Report back to the coordinator at each applicable stop gate with: branch/bookmark, pinned `base..head` SHA, linked issue(s), files changed, checks run and results (plus anything not checked), intentional choices, review verdict/fixes, and any cross-branch integration glue or open risks.

## 3. Monitor phase handbacks and trigger late-stage manual skills

- **Wake on worker handbacks, not tight polling:** Prefer event-driven phase reports from each worker back to the coordinator thread, with at most a coarse backup check on long multi-stage runs so timer churn does not exhaust usage limits. On hosts without cross-thread messaging, have the worker end its turn cleanly for the coordinator or user to pick up.
- **Trigger late-stage manual-only skills just in time:** When a late-stage step requires a manual-only skill (`disable-model-invocation: true`), wait for the worker's passing phase report and send a dedicated follow-up turn beginning with the target host's native invocation syntax for that skill (keep volatile host-specific launcher quirks out of this skill).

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

**Example 3: Unscoped double review + timer polling vs. turn-1 issue linking and single-budget phase handoff**

Weak:
> In Block 6 of the billing webhook worker's launch brief: skip linking issue `#42`, have both the worker and coordinator run separate full reviews, tell the worker in plain prose to run manual-only `land-prs` when done, and poll every 15 minutes on a timer. (Unlinked issue, duplicate review cost, manual-only skill fails to trigger, and timer churn drains quota.)

Better:
> - **Block 3 (issue & VCS):** Link issue `#42` to this worker thread on turn 1; stay local on `feat/billing-webhook` off `main` (no push, PR, or merge).
> - **Block 6 (review budget & return):** After full checks pass on `services/billing/**`, run one per-branch `request-review` using Model C (`high` effort), apply fixes for valid findings, and report back to the coordinator with `base..head` SHA, `#42`, checks run vs. not checked, intentional choices, and review verdict. Do not run a second full coordinator review unless cross-branch glue is added.
> - **Coordinator follow-up (only if a manual-only late-stage skill is needed):** Wait for the worker's green handback, then send a dedicated follow-up turn starting with the host's native trigger for that manual-only skill.
