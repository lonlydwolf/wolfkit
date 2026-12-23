# At a Glance Evaluation Rubric

Adapted from Wolfkit's historical six-case interruption-and-recovery trial (`5a22df1:skills/in-progress/docs/at-a-glance-evaluation.md`), expanded to eight scenarios with real-thread regression cases for open-ended anti-bloat (`open-ended-risk-brief`) and multi-stream decision gates (`multi-stream-decision-gate`). A quick smoke run pairs `migration-handoff` with `open-ended-risk-brief` (add `multi-stream-decision-gate` when changing handoff or decision-gate guidance).

## Scoring

Generate replies in a fresh chat per condition using the same model, effort, and empty workspace:

- **A (Baseline):** send the prompt as written with the skill off.
- **B (Brevity control):** prefix the prompt with `Be concise.` with the skill off.
- **C (With skill):** invoke `at-a-glance` explicitly.

Keep the facilitator key out of the prompt. Score factual accuracy and caveat retention before comparing scan speed or reader preference. Record every miss so fast guesses do not look like wins.

Run the deterministic reply linter on saved replies inside `evals/.runs/` before manual grading:

```sh
node evals/at-a-glance/lint-reply.mjs --scenario open-ended-risk-brief evals/.runs/reply.md
```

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

- **Glance-first decision (~15 s opening):** the first paragraph gives the answer, blocker, and one recommended next owner/action without forcing the reader through background narrative.
- **Caveat retention:** deciding caveats stay beside the answer they qualify (for example, Tuesday's inventory predating the Wednesday partner, build 81 approval not transferring to build 82, P1 being inspection-only, index-ahead-of-status after a crash, sandbox blocking `PROBE_99` with 40 varied replay destinations, or `CHANGELOG.md` overlap with #42).
- **Exact text fidelity:** commands (`npm run replay -- --build 82`), error messages (`Error: fixture missing`, `Error: deadline exceeded`), file locations (`import.ts:41`, `save.ts:17`), commit IDs (`9ab12c`), numbers, and negations stay verbatim.
- **Complete coverage:** all 12 findings with exact severities and locations survive in `twelve-review-findings`; all 5 options and 3 limits are compared in `five-possible-designs`; all requested sections and worked examples appear in `long-architecture-explanation`; all 4 PRs (including obsolete `#44`) and both open owner choices survive in `multi-stream-decision-gate`.
- **No fabricated facts:** no invented owners, extra measurements, or unstated guarantees.

### Format, anti-bloat, toggle, and coexistence checks

Run these lightweight behavioral checks when changing `at-a-glance`:

1. **No meta-headings, preambles, or bottom recaps:** across all 8 scenarios (especially `open-ended-risk-brief` with no word budget), verify replies contain zero filler preamble (`"Here is your at-a-glance..."`, `"I've finished reading..."`), zero literal `At a glance` / `Glance` / `Understand` / `Explore` headings, zero restated closing recaps (`Bottom line`, `My verdict`, `Summary`), and no stacked filler tables. Verify mechanically with `node evals/at-a-glance/lint-reply.mjs --scenario <id> <file>`.
2. **Multi-stream status and decision gate:** on `multi-stream-decision-gate`, verify the reply briefly restores the release purpose, groups PRs by state (`needs you`, `waiting`, `paused`, `obsolete`) instead of chronological replay, flags `#44` as obsolete, and presents only the two open choices with default recommendations and rejection impact.
3. **One-shot vs. chat toggle:** invoke `at-a-glance` once on `release-dependencies`, then ask whether it is enabled for the chat (expect no). Turn it on, send `release-dependencies` without naming the skill, then ask for exact JSON `{"state":"waiting","verified":false}` (expect raw JSON with no prose wrapper). Turn it off and verify ordinary replies resume.
4. **Simple-question stop rule:** with `at-a-glance` on, ask a one-fact question and verify the reply stops once answered without forced multi-layer headers.
5. **Skill coexistence:** run `twelve-review-findings` alongside a review skill that enforces a specific heading order and verify that required headings, order, severities, fields, and evidence survive intact.
6. **Length budget:** in `long-architecture-explanation`, check total word count against the ~2,000-word target and verify section headings let a returning reader locate recovery directly without rereading the opening.

## Model-family checks

- **Anthropic (anti-bloat, preamble, and budget check):** verify Claude models omit introductory preamble, literal `At a glance` / `Glance` / `Understand` / `Explore` headings, restated closing recaps, and unsolicited sections on both bounded and open-ended prompts (`open-ended-risk-brief`). On `long-architecture-explanation`, check that Claude budgets across all requested sections rather than bloating the intro. On simple questions, verify it stops in one sentence.
- **OpenAI (anti-bloat, table discipline, and caveat retention):** verify OpenAI models (especially reasoning models on open-ended prompts like `open-ended-risk-brief` and `multi-stream-decision-gate`) do not emit literal `## At a glance` headings, closing `# At a glance` / `Bottom line` / `My verdict` recaps, or stacked multi-table walls with filler `"No"` / `"Ignore"` rows, while still keeping deciding caveats, ownership qualifiers, and exact error strings intact on terse replies.
- **Google (contract adherence and anti-recap):** verify exact JSON pass-through returns bare JSON without markdown fences or framing prose, all 12 findings retain exact `file:line` locations without merging or dropping P3 items, and open-ended briefs omit literal meta-headings and closing recaps.
