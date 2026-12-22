# Contributing to Wolfkit

## Local setup

Install dev dependencies and run the repository checks:

```sh
npm ci
npm run check
npm test
```

Link active skills locally for manual testing (supports `--dry-run`, `--unlink`, and `HOME` override):

```sh
./scripts/link-skills.sh --dry-run
./scripts/link-skills.sh
```

## Skill lifecycle

- `skills/incubating/`: new or experimental skills under trial.
- `skills/core/`: proven daily drivers registered in the [skill catalog](.claude-plugin/README.md).
- `skills/archive/`: parked or unpromoted skills excluded from the catalog and [scripts/link-skills.sh](scripts/link-skills.sh).

Never add `skills/<collection>/SKILL.md`. See [AGENTS.md](AGENTS.md) for skill authoring standards and invocation policy rules.

## Documentation style

- Maintained documentation uses no em dashes (U+2014). Use commas, colons, parentheses, or separate sentences instead.
- Keep relative Markdown links and `#heading` anchors valid; [scripts/check.mjs](scripts/check.mjs) verifies both.

## Commits and pull requests

- Use Conventional Commits (`feat(scope): summary`, `fix(scope): summary`, `docs(scope): summary`, `chore(scope): summary`).
- Write imperative titles of 72 characters or fewer with no trailing period.
- For agent-authored commits, end the commit message with a blank line followed by `Model: <model name>` trailers (one per implementing model).
- Run `npm run check` and `npm test` before opening a pull request.
