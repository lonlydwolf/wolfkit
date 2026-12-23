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
| [request-review](skills/core/request-review/SKILL.md) | Manual only | Runs a second-model review on a finished task or whole change, with each author answering the findings on their own part. |
| [file-pr](skills/core/file-pr/SKILL.md) | Model-invocable or manual | Writes a pull request description covering why the change exists, what changed, what was verified, and the merge risk. |
| [commit-message](skills/core/commit-message/SKILL.md) | Model-invocable or manual | Writes a VCS-agnostic or Git commit message from its diff with conventional titles, concise bodies, and `Model:` trailers. |
| [jj-commit-message](skills/core/jj-commit-message/SKILL.md) | Model-invocable or manual | Extends `commit-message` with Jujutsu (`jj`) change-description rules, safety rails, and headless editor notes. |

See [skills/core/README.md](skills/core/README.md) for invocation details and terminal usage examples.

## Incubating skills

| Skill | Invocation | What it does |
|---|---|---|
| [mine-threads](skills/incubating/mine-threads/SKILL.md) | Manual only | Mines T3 Code threads for repeated friction or standout openings and proposes 1 to 3 concrete skill improvements. |

See [skills/incubating/README.md](skills/incubating/README.md) for incubating skill notes.

## Catalog and development

- Active skills are registered in the [skill catalog](.claude-plugin/README.md) ([marketplace.json](.claude-plugin/marketplace.json)).
- Parked skills live in [skills/archive](skills/archive/README.md) and are excluded from the catalog.
- Local linking, validation, and authoring rules are documented in [CONTRIBUTING.md](CONTRIBUTING.md).

## License

This repository is licensed under the [MIT License](LICENSE).
