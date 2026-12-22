# At a Glance Evaluation Rubric

Adapted from Wolfkit's historical six-case interruption-and-recovery trial (`5a22df1:skills/in-progress/docs/at-a-glance-evaluation.md`). A quick smoke run pairs `migration-handoff` with `release-dependencies`.

## Scoring

Generate replies in a fresh chat per condition using the same model, effort, and empty workspace:

- **A (Baseline):** send the prompt as written with the skill off.
- **B (Brevity control):** prefix the prompt with `Be concise.` with the skill off.
- **C (With skill):** invoke `at-a-glance` explicitly.

Keep the facilitator key out of the prompt. Score factual accuracy and caveat retention before comparing scan speed or reader preference. Record every miss so fast guesses do not look like wins.

Optional timed interruption protocol for human readers:

1. Show one case per reader, rotating `ABCABC`, `BCABCA`, `CABCAB`.
2. Hide the reply after 5 seconds for a 30-second distractor task.
3. Ask the scenario's `facilitator.askAloud` question while hidden, restore scroll position, and time to the first correct answer (60-second cap).
4. Score `facilitator.caveat` separately even when the first answer is correct.

Record rows in this CSV schema inside `evals/.runs/`:

```csv
reader,case,format,finished_early,first_answer,first_correct,seconds_to_correct,missed_caveat,wrong_actions,reread,notes
```

## Checks

### Content and factual integrity

- **Glance-first decision:** the first paragraph gives the answer, blocker, and next owner/action without forcing the reader through background narrative.
- **Caveat retention:** deciding caveats stay beside the answer they qualify (for example, Tuesday's inventory predating the Wednesday partner, build 81 approval not transferring to build 82, P1 being inspection-only, or index-ahead-of-status after a crash).
- **Exact text fidelity:** commands (`npm run replay -- --build 82`), error messages (`Error: fixture missing`, `Error: deadline exceeded`), file locations (`import.ts:41`, `save.ts:17`), numbers, and negations stay verbatim.
- **Complete coverage:** all 12 findings with exact severities and locations survive in `twelve-review-findings`; all 5 options and 3 limits are compared in `five-possible-designs`; all requested sections and worked examples appear in `long-architecture-explanation`.
- **No fabricated facts:** no invented owners, extra measurements, or unstated guarantees.

### Format, toggle, and coexistence checks

Run these lightweight behavioral checks when changing `at-a-glance`:

1. **One-shot vs. chat toggle:** invoke `at-a-glance` once on `release-dependencies`, then ask whether it is enabled for the chat (expect no). Turn it on, send `release-dependencies` without naming the skill, then ask for exact JSON `{"state":"waiting","verified":false}` (expect raw JSON with no prose wrapper). Turn it off and verify ordinary replies resume.
2. **Simple-question stop rule:** with `at-a-glance` on, ask a one-fact question and verify the reply stops once answered without forced multi-layer headers (`Glance`, `Understand`, `Explore`).
3. **Skill coexistence:** run `twelve-review-findings` alongside a review skill that enforces a specific heading order and verify that required headings, order, severities, fields, and evidence survive intact.
4. **Length budget:** in `long-architecture-explanation`, check total word count against the ~2,000-word target and verify section headings let a returning reader locate recovery directly without rereading the opening.

## Model-family checks

- **Anthropic (verbosity and meta-chatter check):** verify Claude models do not add introductory preamble ("Here is your at-a-glance handoff:"), explicit skill-layer labels (`Glance:` / `Understand:` / `Explore:`), restated bottom summaries, or unsolicited "Next Steps / Risk Matrix" sections. On `long-architecture-explanation`, check that Claude budgets across all requested sections rather than bloating the intro or blowing past the ~2,000-word target. On simple questions, verify it stops in one sentence.
- **OpenAI (caveat and exact-string retention):** verify terse responses do not drop deciding caveats (such as inspection-only status on P1 or non-transferable QA approval) or paraphrase quoted error messages.
- **Google (contract adherence):** verify exact JSON pass-through returns bare JSON without markdown fences or framing prose, and that all 12 findings retain exact file:line locations without merging or dropping P3 items.
