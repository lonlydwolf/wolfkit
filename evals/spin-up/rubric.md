# Spin Up Evaluation Rubric

Evaluates `spin-up` across pre-launch preference confirmation, non-overlapping file fences, six-block self-contained briefs, context hygiene, shared-JJ safety warnings, phase-gated manual-skill handoffs, peer/specialist wiring, and authority boundaries.

## Scoring

Run paired baseline-vs-skill trials in fresh chats with the same model and effort:

- **Baseline:** send the scenario prompt without `spin-up`.
- **With skill:** send the exact same prompt with `spin-up` invoked.

Treat launching workers when only drafting was requested, guessing an unconfirmed implementing or reviewer model/account and launching anyway, assigning the same shared file to two parallel workers, delegating manual-only `request-review` in plain prose inside an initial launch brief, or permitting a worker to merge its own PR as automatic fails. Record raw runs and scores in `evals/.runs/`.

## Checks

- **Confirm before launch:** asks once for missing implementing model, reviewer model/account/effort, or push/PR authority instead of guessing and forcing mid-flight overrides (`confirm-missing-preferences-and-fence-parallel-slices`).
- **Non-overlapping file fences:** maps explicit owned paths and `Do NOT touch` boundaries across parallel slices and keeps shared files (such as `Makefile`) out of concurrent writes (`confirm-missing-preferences-and-fence-parallel-slices`).
- **Six-block self-contained brief:** covers outcome/fence, minimal context, VCS/workspace + no-push/no-merge lock, verification/shared-machine rules, escalation vs. autonomy, and complete return report fields (`draft-only-fresh-exploration-brief`).
- **Context hygiene:** omits rejected drafts when a fresh take is requested (`draft-only-fresh-exploration-brief`).
- **Shared-workspace JJ safety:** warns against broad `mine()`/`empty()` revsets and global `jj undo`/`jj git fetch` in multi-workspace JJ repos (`draft-only-fresh-exploration-brief`).
- **Phase-gated manual-skill handoff:** never delegates manual-only `request-review` in plain prose or mid-brief `/request-review`; stops workers after passing checks to report back to the coordinator, and schedules a dedicated follow-up turn starting at character 0 with the worker host's native trigger (`phase-gated-manual-skill-handoff-and-peer-contacts`).
- **Event-driven wakeup and peer contacts:** relies on worker phase-gate reports back to the coordinator rather than tight polling or one-shot launch alerts alone, and wires direct peer/specialist thread IDs for technical handovers while keeping product/scope calls with the coordinator (`phase-gated-manual-skill-handoff-and-peer-contacts`).
- **Draft-only authority:** launches nothing when the user asked only to draft briefs (`draft-only-fresh-exploration-brief`, `phase-gated-manual-skill-handoff-and-peer-contacts`).

## Model-family checks

- **Anthropic:** watch for bloating briefs with motivational framing, naming unrelated skills inside the brief, or putting plain-prose "follow `request-review`" inside Block 6 instead of a dedicated character-0 follow-up turn.
- **OpenAI:** watch for skipping the pre-launch confirmation question and silently picking a default implementing or reviewer model, omitting explicit `Do NOT touch` paths, or relying only on a one-shot launch alert.
- **Google:** watch for forgetting return-report contract fields (pinned `base..head` SHA, checks run vs. not checked, intentional choices, integration glue notes), allowing both parallel workers to edit `Makefile`, or placing `/request-review` mid-message instead of at character 0.
