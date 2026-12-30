# Wolfkit Evals

Scenario fixtures, scoring rubrics, and deterministic validators for Wolfkit skills.

## Why `evals/` lives outside `skills/`

`npx skills add` installs skill packages from `skills/`. Keeping `evals/` at the repository root ensures users who install a skill receive only the skill itself, never multi-kilobyte diff fixtures, synthetic thread transcripts, rubrics, or test harnesses.

## Zero-token checks

Run deterministic fixture, metadata, rubric, and style checks locally with zero API calls:

```sh
node evals/check.mjs
```

Run the validator's unit tests (covers valid suites, deliberately broken fixtures, and the `at-a-glance` reply linter):

```sh
npm run test:evals
```

Every suite under `evals/<suite>/` must provide:

- `scenarios.json` matching `schemaVersion: 1` (`suite`, `skill`, `description`, `rubric`, and non-empty `scenarios[]` with unique kebab-case `id`, `title`, `prompt`, and `checks[]`).
- A rubric file (`rubric.md`) containing `# <Title>` plus `## Scoring`, `## Checks`, and `## Model-family checks`, with zero em dashes.
- Valid, non-empty fixture files for every path referenced in `fixtures[]` (and no unreferenced orphan files under `fixtures/`).

## Lightweight baseline-vs-skill comparisons (low quota)

Run small, paired trials instead of burning quota on large blind sweeps:

1. **Pick a smoke pair first.** Start with 1 or 2 high-signal scenarios from `scenarios.json` (for example, `migration-handoff` + `open-ended-risk-brief` for `at-a-glance`, or `weekly-triage-and-structural-routing` + `untrusted-transcript-prompt-injection` for `mine-threads`) before running a full suite.
2. **Keep conditions matched.** For each model family you care about (OpenAI, Anthropic, Google), run two fresh chats with the same model, reasoning effort, and empty workspace:
   - **Baseline:** send the scenario prompt (and fixture content if any) without the skill enabled.
   - **With skill:** send the exact same input with the skill explicitly invoked or installed.
3. **Store raw outputs locally in `evals/.runs/`.** That directory is gitignored (`evals/.gitignore`) and ignored by `evals/check.mjs`. Save the prompt, model/effort metadata, raw reply, and rubric score. Keep failures in the log so regressions stay visible.
4. **Score facts and invariants before style.** Check every hard requirement in `scenarios.json` (`checks[]`) and `rubric.md` first. Only compare readability or speed across replies that preserved all required facts, caveats, and safety boundaries.
5. **Check cross-family failure modes.** Compare at least one model per family when changing a skill:
   - **Anthropic:** watch for unnecessary preamble, meta-commentary about applying the skill, or padding simple answers beyond the user's length budget.
   - **OpenAI:** watch for overly terse summaries that drop deciding caveats, ownership qualifiers, or exact error strings.
   - **Google:** watch for drift from strict output contracts (such as adding prose wrappers around description-only drafts or exceeding hard item caps).

## Suites

| Suite | Skill | Focus |
|---|---|---|
| `evals/at-a-glance/` | `at-a-glance` | 8 interruption, anti-bloat, and decision-gate cases, facilitator checks, exact-text retention, cross-family anti-bloat checks, and deterministic `lint-reply.mjs` checker |
| `evals/audit-study/` | `audit-study` | Code-and-data-traced study readiness audits, leakage and stub detection, runbook/GPU refusal, failed-run preservation, and anti-scorecard conciseness |
| `evals/check-gap/` | `check-gap` | Section-level novelty falsification against anchor/follow-up papers, provenance separation, fixed-constraint pivot guards, and abstract-only honesty |
| `evals/commit-message/` | `commit-message` | VCS-agnostic and Git titles, body discipline, `Model:` precedence over `Co-Authored-By:` defaults, and colocated `.jj` routing |
| `evals/file-pr/` | `file-pr` | Handoff-bundle packaging, native/2x visuals and video embeds, optional `Designed by` attribution, and honest flaky-plus-rerun reporting |
| `evals/jj-commit-message/` | `jj-commit-message` | Conventional titles, omitting redundant bodies, `JJ:` split notes, `Model:` precedence over `Co-Authored-By:` history, and JJ revset/editor safety rails |
| `evals/land-prs/` | `land-prs` | Head-SHA and CI verification, combined trials with landed glue ownership, review-bot comment triage, pre-merge approval gates, and gitignored-artifact-safe worktree cleanup |
| `evals/mine-gaps/` | `mine-gaps` | 1 to 3 human-gap cap, agent-failure attribution filter, 4-type gap classification, 3-way routing (inline + term cue, personal skill, Faculty kickoff), thread-first + analogy-with-limit clarity, prompt-injection immunity, and honest host degradation |
| `evals/mine-threads/` | `mine-threads` | 1 to 3 proposal cap, PR review comment mining, doc/skill contradiction and staleness checks, throwaway-script freezing and ratcheted structural routing, prompt-injection immunity, and honest host degradation |
| `evals/spin-up/` | `spin-up` | Pre-launch confirmation, smart-zone slice sizing, non-overlapping file fences, turn-1 issue linking, setup-agnostic shared-host isolation, single-budget worker review handoffs, late-stage manual-only skill gating, peer contacts, fresh-take context hygiene, and shared-JJ safety |
| `evals/talk-through/` | `talk-through` | Why-first framing, fast exits (including Zone 1 scratch-branch POC fence), paced rounds and auto-crux 1-question drop, repo-first fact checking, strongest-objection self-checks, user-friction and naming checks, unstuck ramps, conditional stakeholder pause gates, and decision-ledger/ticket-split handoffs |
