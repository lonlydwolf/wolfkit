# Wolfkit Agent Guide

## Layout

- `skills/core/`: proven daily drivers registered in [.claude-plugin/marketplace.json](.claude-plugin/marketplace.json).
- `skills/incubating/`: candidate skills under trial (if present).
- `skills/archive/`: parked skills excluded from the catalog and local linking.
- `evals/`: behavioral checks for skill prompts and triggers (if present).
- `scripts/`: [check.mjs](scripts/check.mjs) validator and [link-skills.sh](scripts/link-skills.sh) local dev linker.

## Authoring skills

- Start from an observed session win or repeated friction, not hypothetical advice.
- Write only behavior deltas over frontier-model defaults, backed by 1 to 3 concrete contrast examples (weak vs. better). There is no fixed line cap, so cut anything frontier models already do reliably.
- Respect always-on context rent: default to user-invoked skills (`disable-model-invocation: true` in `SKILL.md` paired with `policy.allow_implicit_invocation: false` in `agents/openai.yaml`). Make a skill model-invocable only when auto-triggering earns its description tokens, and keep its description narrow and trigger-specific.
- Never add a parent `skills/<collection>/SKILL.md`, because it hides nested skills during discovery.
- Keep maintained documentation free of em dashes.

## Verification and workflow

- Run `npm run check`, `npm test`, `node evals/check.mjs`, and `node --test evals/check.test.mjs` after edits and before committing.
- Verify skill behavior changes against [evals/README.md](evals/README.md) when relevant evals exist.
- Keep [.claude-plugin/marketplace.json](.claude-plugin/marketplace.json) synced with active skills (never list `skills/archive/`).
- Follow Conventional Commits and include a `Model: <name>` trailer on agent-authored commits; see [CONTRIBUTING.md](CONTRIBUTING.md).
