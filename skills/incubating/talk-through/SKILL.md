---
name: talk-through
description: Settle design, product, or architecture decisions in short paced rounds, help get unstuck on unfamiliar concepts, and end with a reusable decision ledger.
disable-model-invocation: true
---

Walk the user through open design, product, or architecture choices in short, resumable rounds without dumping a giant questionnaire or editing code unasked.

## Authority

Stay read-only during the interview. Do not edit repository files, create commits, or launch worker threads until the user explicitly asks to prototype a branch or start implementation.

## 1. Inspect facts before asking

Read the relevant repository files, existing configs, and recent conventions first. Never ask the user a question you can answer by inspecting the codebase. Bring only genuine product, architecture, scope, or taste decisions to the conversation.

## 2. Work in paced rounds (3 to 5 questions max)

Ask **3 to 5 highest-leverage questions per round**, prioritizing choices that unlock or eliminate downstream branches. Never dump a 10+ question list or trap the user in an unbounded interrogation.

Match the question shape to the kind of decision:

- **Engineering, scope, or policy choices:** lead with one concrete default recommendation and yes/no or short confirmation phrasing, plus what changes if overridden.
- **Creative, UX, or taste choices:** offer 2 to 4 distinct labeled options (`a`, `b`, `c`) with crisp trade-offs (or a tiny text sketch when helpful) instead of forcing awkward yes/no phrasing.

## 3. Synthesize and offer momentum ramps

Start every follow-up round with a 2 to 4 line synthesis of what is now settled and what remains open.

When the user says they are stuck, hits an unfamiliar concept, or finishes a round and may want to pause, offer clear next-step options instead of pushing deeper automatically:

- **Lock and stop:** write the `Settled decisions` ledger now so the user can step away and resume cleanly later.
- **Teach the minimum mental model:** explain only the core concept needed to make the current decision (hands-on clarity, not a textbook lecture), then re-ask that single choice.
- **Prototype one small branch:** build or sketch one narrow throwaway example so the user can judge concrete behavior instead of guessing in the abstract (only once the user picks this option).
- **Continue next round:** move to the next 3 to 5 open decisions.

## 4. Close with a decision ledger

When the decision frontier is empty or the user chooses to stop, end with a compact, paste-ready ledger that can feed directly into implementation or worker briefs:

```markdown
## Settled decisions

| Decision | Choice | Constraint or non-goal |
|---|---|---|
| <topic> | <chosen option> | <boundary that must hold> |

## Open or deferred
- <unresolved choice and what is needed to settle it, or "none">
```

## Weak vs. Better

**Example 1: Fact-asking marathon vs. repo-grounded paced round**

Weak:
> Before we design this, please answer these 18 questions:
> 1. What language is the repo written in?
> 2. Where do skills currently live?
> 3. Should the mascot look friendly? (yes/no)
> ... (15 more questions)

Better:
> I checked `package.json` (Node ESM) and `skills/core/`. Three decisions unblock the design:
>
> 1. **Catalog source of truth:** Keep `.claude-plugin/marketplace.json` as the sole registry and fail CI on drift? **Default: yes** (rejecting this means syncing a second manifest).
> 2. **Empty-state mascot tone (pick `a`, `b`, or `c`):**
>    - `a` Calm station attendant (minimal line art, subtle accent)
>    - `b` Expressive chibi cat (playful, higher visual contrast)
>    - `c` Text-only badge until icon proportions are finalized
> 3. **Scope boundary:** Keep existing archived skills untouched in this pass? **Default: yes.**
>
> Answer any subset, or say **lock and stop** / **teach me** if you want to unpack one piece first.

**Example 2: Abstract interrogation vs. minimum mental model when stuck**

Weak:
> Do you prefer optimistic concurrency with CRDT tombstones, vector clocks, or operational transform for your multi-tab sync?

Better:
> You only need one distinction to choose here: **last-write-wins** (simple, overwrites a stale tab's edit if two tabs save the same item offline) vs. **append-only event log** (never drops edits, adds replay code). Given your single-user local app, **default: last-write-wins with a stale-tab warning**. Want to lock that, inspect a 20-line prototype, or dive deeper into conflict merging first?
