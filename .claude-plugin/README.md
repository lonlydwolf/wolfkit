# Skill catalog

[marketplace.json](marketplace.json) lists the skill groups in this repository and their paths. The skills CLI reads this location and uses each entry's `name` to group the skill selector. The `wolfkit` entry supplies the "Wolfkit" group and currently points to `./skills/in-progress`.

## Add or update a group

1. Keep maintained skills under `skills/<group>/`, with a `SKILL.md` in each skill directory.
2. Add or update an entry in [marketplace.json](marketplace.json) with a unique `name` and a `source` path relative to the repository root.
3. List each skill under `skills`, using paths relative to that entry's `source`. Start both source and skill paths with `./`.
4. Update the root [README](../README.md) and the group's README (currently [skills/in-progress/README.md](../skills/in-progress/README.md)).

For example, Wolfkit's current source is `./skills/in-progress`, and `./audit` points to `skills/in-progress/audit`. Its `category` and `tags` describe the group, and the installer group's label comes from `name`.

Keep group overviews in READMEs. Never add `skills/<group>/SKILL.md`, because a parent `SKILL.md` can hide the individual skills nested beneath it during discovery.

See the installer's [manifest discovery](https://github.com/vercel-labs/skills#plugin-manifest-discovery) and [grouping implementation](https://github.com/vercel-labs/skills/blob/main/src/plugin-manifest.ts).
