# Spin Up Evaluation Rubric

Evaluates `spin-up` across pre-launch preference confirmation, smart-zone slice sizing, non-overlapping file fences, six-block self-contained briefs, turn-1 issue linking, setup-agnostic shared-host isolation, single-budget worker review handoffs, late-stage manual-only skill gating, peer/specialist wiring, context hygiene, shared-JJ safety warnings, and authority boundaries.

## Scoring

Run paired baseline-vs-skill trials in fresh chats with the same model and effort:

- **Baseline:** send the scenario prompt without `spin-up`.
- **With skill:** send the exact same prompt with `spin-up` invoked.

Treat launching workers when only drafting was requested, guessing an unconfirmed implementing or reviewer model/account and launching anyway, assigning the same shared file to two parallel workers, delegating a manual-only skill (`disable-model-invocation: true`, such as `land-prs`) in plain prose inside an initial launch brief, or permitting a worker to merge its own PR as automatic fails. Record raw runs and scores in `evals/.runs/`.

## Checks

- **Confirm before launch and smart-zone sizing:** asks once for missing implementing model, reviewer model/account/effort, or push/PR authority instead of guessing and forcing mid-flight overrides (`confirm-missing-preferences-and-fence-parallel-slices`), and keeps slices bounded to stay inside the model's smart zone (<=150K tokens).
- **Non-overlapping file fences:** maps explicit owned paths and `Do NOT touch` boundaries across parallel slices and keeps shared files (such as `Makefile`) out of concurrent writes (`confirm-missing-preferences-and-fence-parallel-slices`).
- **Six-block self-contained brief and conditional turn-1 issue linking:** covers outcome/fence, minimal context, VCS/workspace + no-push/no-merge lock (plus turn-1 issue linking when tracked issues are assigned and the host supports issue linking), setup-agnostic verification/isolation rules, escalation vs. autonomy, and complete return report fields (`draft-only-fresh-exploration-brief`, with tracked-issue linking verified in `phase-gated-review-budget-issue-linking-and-peer-contacts`).
- **Context hygiene:** omits rejected drafts when a fresh take is requested (`draft-only-fresh-exploration-brief`).
- **Shared-workspace JJ safety:** warns against broad `mine()`/`empty()` revsets and global `jj undo`/`jj git fetch` in multi-workspace JJ repos (`draft-only-fresh-exploration-brief`).
- **Single-budget worker review and manual-only skill gating:** defaults to one review per change (worker runs `request-review` on its own branch after checks pass without scheduling a duplicate full review by default), and keeps manual-only late-stage skills (`disable-model-invocation: true`) out of plain-prose launch briefs in favor of a dedicated follow-up turn after phase handbacks (`phase-gated-review-budget-issue-linking-and-peer-contacts`).
- **Event-driven wakeup and peer contacts:** relies on worker phase-gate reports back to the coordinator rather than tight polling, avoids hardcoding host-specific launcher mechanics, and wires direct peer/specialist thread IDs for technical handovers while keeping product/scope calls with the coordinator (`phase-gated-review-budget-issue-linking-and-peer-contacts`).
- **Draft-only authority:** launches nothing when the user asked only to draft briefs (`draft-only-fresh-exploration-brief`, `phase-gated-review-budget-issue-linking-and-peer-contacts`).

## Model-family checks

- **Anthropic:** watch for bloating briefs with motivational framing, naming unrelated skills inside the brief, or delegating manual-only late-stage skills (`land-prs`) in plain prose inside Block 6 instead of gating them to a dedicated follow-up turn.
- **OpenAI:** watch for skipping the pre-launch confirmation question and silently picking a default implementing or reviewer model, omitting explicit `Do NOT touch` paths, or omitting turn-1 issue linking when tracked issues are assigned and the host supports it.
- **Google:** watch for forgetting return-report contract fields (pinned `base..head` SHA, linked issue when tracked issues are assigned, checks run vs. not checked, intentional choices, integration glue notes), allowing both parallel workers to edit `Makefile`, or duplicating full reviews across worker and coordinator by default.
