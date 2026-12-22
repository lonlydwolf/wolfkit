# Wolfkit

Standalone agent skills for everyday software engineering work, extracted from `lonlydwolf/skills` with commit history preserved. The Faculty learning-course skills live separately in `lonlydwolf/faculty`.

The five extracted skills currently live under [skills/in-progress](skills/in-progress/README.md) while Wolfkit's dedicated structure is prepared:

| Skill | What it does |
|---|---|
| [audit](skills/in-progress/audit/SKILL.md) | Audits a repository or one area of it and reports how it works, what is wrong with evidence, and what to do about each problem without changing files. |
| [request-review](skills/in-progress/request-review/SKILL.md) | Runs a second-model review on a finished task or whole change, with each author answering the findings on their own part. |
| [file-pr](skills/in-progress/file-pr/SKILL.md) | Writes a pull request description covering why the change exists, what changed, what was verified, and the merge risk. |
| [jj-commit-message](skills/in-progress/jj-commit-message/SKILL.md) | Writes a Jujutsu (`jj`) change description from its diff following the repository's conventions. |
| [at-a-glance](skills/in-progress/at-a-glance/SKILL.md) | Formats agent replies so a reader can quickly scan the answer, blockers, and next action. |

Each skill is independent and registered in the [skill catalog](.claude-plugin/README.md) ([marketplace.json](.claude-plugin/marketplace.json)).

## Install

```sh
npx skills@latest add lonlydwolf/wolfkit
```

Choose your preferred tool and any subset of skills you want. See [skills/in-progress/README.md](skills/in-progress/README.md) for invocation notes and terminal usage examples.

## License

This repository is licensed under the [MIT License](LICENSE).
