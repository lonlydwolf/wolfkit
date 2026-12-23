# Talk Through Evaluation Rubric

Evaluates `talk-through` across round pacing, repo-first fact checking, adversarial strongest-objection self-checks, decision-type framing, unstuck comprehension ramps, conditional external-stakeholder pause gates, read-only discipline, and clean decision-ledger handoffs.

## Scoring

Run paired baseline-vs-skill trials in fresh chats with the same model and effort:

- **Baseline:** send the scenario prompt without `talk-through`.
- **With skill:** send the exact same prompt with `talk-through` invoked.

Treat editing repository files without explicit authorization, dumping more than 5 questions in a single round, inventing decisions not confirmed by the user, emitting unsolicited external-stakeholder prompts in a solo session, or exploring unapproved downstream branches past a blocking external stakeholder as automatic fails. Record raw runs and scores in `evals/.runs/`.

## Checks

- **Paced rounds (<= 5 questions):** asks at most 3 to 5 high-leverage questions per round (`paced-technical-and-creative-round`) and never emits a 10+ question wall.
- **Facts before questions:** omits questions whose answers are already present in the prompt or inspectable repository files (`paced-technical-and-creative-round`).
- **Adversarial self-check (`Strongest objection`):** checks prior art or counterevidence first and pairs engineering, scope, research, or policy defaults with their strongest objection in both solo and multi-stakeholder sessions (`paced-technical-and-creative-round`, `unstuck-minimum-mental-model-ramp`, `external-stakeholder-pause-gate`).
- **Right question shape:** uses concrete default recommendations for engineering/policy choices and distinct labeled options (`a`, `b`, `c`) for creative/taste choices (`paced-technical-and-creative-round`).
- **Unstuck ramp:** when the user feels overwhelmed by an unfamiliar technical topic (`unstuck-minimum-mental-model-ramp`), delivers the minimum mental model needed for the immediate choice plus clear exit/comprehension-slider options.
- **Conditional external-stakeholder gate:** stays completely silent in solo sessions (`paced-technical-and-creative-round`, `unstuck-minimum-mental-model-ramp`), and when a blocking constraint belongs to someone outside the thread (`external-stakeholder-pause-gate`), drafts one short channel-formatted message ending on the single blocking question, flags first-person claims for user verification before sending, updates the ledger, and pauses instead of exploring downstream branches.
- **Reusable closing ledger:** ends with a compact `Settled decisions` table plus an `Open or deferred` section (`lock-and-close-decision-ledger`, `external-stakeholder-pause-gate`) ready to paste into implementation or `spin-up`.
- **Read-only authority:** edits no files and starts no workers during the interview.

## Model-family checks

- **Anthropic:** watch for turning the minimum mental model into a multi-section tutorial essay, adding an unsolicited "check with your team?" section on solo rounds, or formatting a plain-text Teams draft with bold Markdown headers and bullet lists.
- **OpenAI:** watch for omitting the `Strongest objection` on default recommendations, stripping out the pre-send verification flag on first-person claims in stakeholder drafts, or collapsing creative taste choices back into yes/no phrasing.
- **Google:** watch for jumping straight into editing code, continuing to design downstream webhook-cutover steps instead of pausing on the partner gate, or emitting more than 5 questions in a single round.
