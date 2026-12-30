# Wolfkit

Standalone agent skills for everyday software engineering work. Learning-course skills live separately in [lonlydwolf/faculty](https://github.com/lonlydwolf/faculty).

## Install

```sh
npx skills@latest add lonlydwolf/wolfkit
```

Choose your preferred tool and any subset of skills when prompted. Add `-g` to install globally.

## Core skills

| Skill | Invocation | What it does |
|---|---|---|
| [at-a-glance](skills/core/at-a-glance/SKILL.md) | Manual only | Formats agent replies so a reader can quickly scan the answer, blockers, and next action. |
| [request-review](skills/core/request-review/SKILL.md) | Model-invocable or manual | Runs a second-model review when explicitly requested by the user or a task brief, with each author answering findings on their own work. |
| [file-pr](skills/core/file-pr/SKILL.md) | Model-invocable or manual | Writes a pull request description covering why the change exists, what changed, what was verified, and the merge risk. |
| [commit-message](skills/core/commit-message/SKILL.md) | Model-invocable or manual | Writes a VCS-agnostic or Git commit message from its diff with conventional titles, concise bodies, and `Model:` trailers. |
| [jj-commit-message](skills/core/jj-commit-message/SKILL.md) | Model-invocable or manual | Extends `commit-message` with Jujutsu (`jj`) change-description rules, safety rails, and headless editor notes. |

See [skills/core/README.md](skills/core/README.md) for invocation details and terminal usage examples.

## Incubating skills

| Skill | Invocation | What it does |
|---|---|---|
| [mine-threads](skills/incubating/mine-threads/SKILL.md) | Manual only | Mines T3 Code threads for repeated friction or standout openings and proposes 1 to 3 concrete skill improvements. |
| [mine-gaps](skills/incubating/mine-gaps/SKILL.md) | Manual only | Mines T3 Code threads for 1 to 3 human knowledge, vocabulary, specification, or verification gaps that steered agents wrong, explains each clearly, and routes them to an inline fix, personal skill, or Faculty kickoff. |
| [talk-through](skills/incubating/talk-through/SKILL.md) | Manual only | Settles design, product, or architecture decisions in short paced rounds, helps get unstuck on unfamiliar concepts, and outputs a decision ledger. |
| [spin-up](skills/incubating/spin-up/SKILL.md) | Manual only | Prepares self-contained single-author briefs with file fences, confirmed model and review settings, and phase-gated handoff contracts for worker threads. |
| [land-prs](skills/incubating/land-prs/SKILL.md) | Manual only | Verifies parallel branches or PRs together, wires cross-branch glue, triages review threads, gates merge approval, and cleans up checkouts. |
| [check-gap](skills/incubating/check-gap/SKILL.md) | Manual only | Stress-tests a candidate research question or pivot against primary papers, tags claim provenance, and protects fixed scope constraints before compute. |
| [audit-study](skills/incubating/audit-study/SKILL.md) | Manual only | Audits an inherited research repo, protocol, and local dataset on CPU before compute to catch leakage, confounds, and stubs while preserving prior artifacts. |

See [skills/incubating/README.md](skills/incubating/README.md) for incubating skill notes.

## Catalog and development

- Active skills are registered in the [skill catalog](.claude-plugin/README.md) ([marketplace.json](.claude-plugin/marketplace.json)).
- Parked skills live in [skills/archive](skills/archive/README.md) and are excluded from the catalog.
- Local linking, validation, and authoring rules are documented in [CONTRIBUTING.md](CONTRIBUTING.md).

## License

This repository is licensed under the [MIT License](LICENSE).
