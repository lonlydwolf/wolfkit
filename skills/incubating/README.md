# Incubating skills

Candidate skills being tested in real work before graduating to [core](../core/README.md). They may change or be removed.

| Skill | Invocation | What it does |
|---|---|---|
| [mine-threads](mine-threads/SKILL.md) | Manual only | Mines T3 Code thread history for repeated friction or standout openings and proposes 1 to 3 concrete skill improvements usable right now. |
| [mine-gaps](mine-gaps/SKILL.md) | Manual only | Mines T3 Code thread history for 1 to 3 human knowledge, vocabulary, specification, or verification gaps that steered agents wrong, explains each clearly, and routes them to an inline fix, personal skill, or Faculty kickoff. |
| [talk-through](talk-through/SKILL.md) | Manual only | Settles design, product, or architecture decisions in short paced rounds, helps get unstuck on unfamiliar concepts, and outputs a reusable decision ledger. |
| [spin-up](spin-up/SKILL.md) | Manual only | Prepares self-contained single-author briefs with explicit file fences, confirmed model and review settings, and phase-gated handoff contracts for worker threads. |
| [land-prs](land-prs/SKILL.md) | Manual only | Verifies parallel branches or PRs together, wires cross-branch integration glue, triages review threads, gates on merge approval, and cleans up checkouts after landing. |
| [check-gap](check-gap/SKILL.md) | Manual only | Stress-tests a candidate research question or pivot against primary papers at the section/table level, tags claim provenance, and holds fixed scope constraints before compute. |
| [audit-study](audit-study/SKILL.md) | Manual only | Audits an inherited research repository, protocol, and local dataset on CPU before compute to expose leakage, confounds, and stubs while preserving prior artifacts. |

## Install

```sh
npx skills@latest add lonlydwolf/wolfkit --skill mine-threads --skill mine-gaps --skill talk-through --skill spin-up --skill land-prs --skill check-gap --skill audit-study
```
