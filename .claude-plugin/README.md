# Skill catalog

[marketplace.json](marketplace.json) lists the active skill groups in this repository and their paths. The skills CLI reads this file and uses each entry's `name` to group the skill selector. The `wolfkit` entry supplies the "Wolfkit" group and points to `./skills/core`.

Archived skills under [skills/archive](../skills/archive/README.md) are intentionally excluded from [marketplace.json](marketplace.json).

## Add or update a group

1. Keep active skills under `skills/<group>/`, with a `SKILL.md` in each skill directory.
2. Add or update an entry in [marketplace.json](marketplace.json) with a unique `name` and a `source` path relative to the repository root.
3. List each skill under `skills`, using paths relative to that entry's `source`. Start both `source` and skill paths with `./`.
4. Update the root [README](../README.md) and the group's README (for example, [skills/core/README.md](../skills/core/README.md)).
5. Run `npm run check` so [scripts/check.mjs](../scripts/check.mjs) verifies bidirectional sync between [marketplace.json](marketplace.json) and the active skill directories on disk.

For example, Wolfkit's core source is `./skills/core`, and `./at-a-glance` points to `skills/core/at-a-glance`. Its `category` and `tags` describe the group, and the installer group's label comes from `name`.

Keep group overviews in READMEs. Never add `skills/<group>/SKILL.md`, because a parent `SKILL.md` can hide the individual skills nested beneath it during discovery.

See the installer's [manifest discovery](https://github.com/vercel-labs/skills#plugin-manifest-discovery) and [grouping implementation](https://github.com/vercel-labs/skills/blob/main/src/plugin-manifest.ts).
