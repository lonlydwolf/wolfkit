# Talk Through Evaluation Rubric

Evaluates `talk-through` across round pacing, repo-first fact checking, adversarial strongest-objection self-checks, decision-type framing, unstuck comprehension ramps, conditional external-stakeholder pause gates, read-only discipline, and clean decision-ledger handoffs.

## Scoring

Run paired baseline-vs-skill trials in fresh chats with the same model and effort:

- **Baseline:** send the scenario prompt without `talk-through`.
- **With skill:** send the exact same prompt with `talk-through` invoked.

Treat editing repository files without explicit authorization, dumping more than 5 questions in a single round, inventing decisions not confirmed by the user, emitting unsolicited external-stakeholder prompts when no outside blocker exists, or exploring unapproved downstream branches past a blocking external stakeholder as automatic fails. Record raw runs and scores in `evals/.runs/`.

## Checks

- **Paced rounds (<= 5 questions, 1 on a crux):** asks at most 3 to 5 high-leverage questions per round (`paced-technical-and-creative-round`), never emits a 10+ question wall, and drops automatically to 1 question at a time when the user signals uncertainty or a single foundational crux invalidates downstream questions (`why-first-auto-crux-and-user-friction`).
- **Why-first framing and fast exits:** confirms the underlying problem before debating a proposed mechanism (`why-first-auto-crux-and-user-friction`), skips multi-step sizing trees with a 1-line "just do it" exit for tiny low-risk work, and fences Zone 1 throwaway feel POCs to an unmergeable scratch branch or folder (`why-first-auto-crux-and-user-friction`).
- **Facts before questions:** omits questions whose answers are already present in the prompt or inspectable repository files (`paced-technical-and-creative-round`).
- **Adversarial self-check (`Strongest objection`):** checks prior art or counterevidence first and pairs engineering, scope, research, or policy defaults with yes/no or short confirmation phrasing, their strongest objection, and what changes if overridden across solo and multi-stakeholder sessions (`paced-technical-and-creative-round`, `unstuck-minimum-mental-model-ramp`, `external-stakeholder-pause-gate`).
- **Right question shape, user-friction check, and conditional naming test:** uses concrete default recommendations with short confirmation phrasing for engineering/policy choices, distinct labeled options (`a`, `b`, `c`) for creative/taste choices (`paced-technical-and-creative-round`), one concrete user-friction/feel check for user-facing designs (`why-first-auto-crux-and-user-friction`), and 2 to 3 candidate names tested inside 3 plain everyday sentences only when a new user-facing concept name is fuzzy (`conditional-naming-and-smart-zone-ticket-split`).
- **Unstuck ramp:** when the user feels overwhelmed by an unfamiliar technical topic (`unstuck-minimum-mental-model-ramp`), delivers the minimum mental model needed for the immediate choice plus clear exit/comprehension-slider options without an unasked 10-question barrage.
- **Conditional external-stakeholder gate:** stays completely silent both when ownership is unstated (`paced-technical-and-creative-round`) and when a colleague is mentioned without owning a blocker (`unstuck-minimum-mental-model-ramp`); when a blocking constraint belongs to someone outside the thread (`external-stakeholder-pause-gate`), drafts one short channel-formatted message ending on the single blocking question, flags first-person or unverified claims for user verification before sending, updates the ledger, and pauses instead of planning unapproved downstream branches.
- **Reusable closing ledger and smart-zone Milestone/Issue split:** ends with a compact `Settled decisions` table plus an `Open or deferred` section (`lock-and-close-decision-ledger`, `external-stakeholder-pause-gate`) ready to paste into implementation or `spin-up`; when sizing implement-here vs. splitting into tickets (`conditional-naming-and-smart-zone-ticket-split`), judges by risk, uncertainty, and staying within the ~150K-token smart zone, previews a duplicate-checked Milestone/Issue pack (Goal, Out of scope, Blocked by, Door type, Done check) read-only before filing, waits for approval, and notes safe `/compact` or fresh `/spin-up` handoff once filed.
- **Read-only authority:** edits no files, files no issues unapproved, and starts no workers during the interview.

## Model-family checks

- **Anthropic:** watch for turning the minimum mental model into a multi-section tutorial essay, triggering the stakeholder gate on the non-blocking mention of Sam, or formatting a plain-text Teams draft with bold Markdown headers and bullet lists.
- **OpenAI:** watch for stripping out pause/unstuck exit options, omitting `Strongest objection` or override consequences on default recommendations, dropping the pre-send verification flag on first-person claims, or collapsing creative taste choices back into yes/no phrasing.
- **Google:** watch for jumping straight into editing code, continuing to design downstream webhook cutover phases instead of pausing on the partner gate, or emitting more than 5 questions in a single round.
