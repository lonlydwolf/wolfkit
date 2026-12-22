# Core skills

Proven daily-driver skills for everyday software engineering work. Each skill is independent: install the full group or pick any subset.

| Skill | Invocation | What it does |
|---|---|---|
| [at-a-glance](at-a-glance/SKILL.md) | Manual only | Formats agent replies so a reader can quickly scan the answer, blockers, and next action. |
| [request-review](request-review/SKILL.md) | Manual only | Runs a second-model review on a finished task or whole change, with each author answering the findings on their own part. |
| [file-pr](file-pr/SKILL.md) | Model-invocable or manual | Writes a pull request description covering why the change exists, what changed, what was verified, and the merge risk. |
| [jj-commit-message](jj-commit-message/SKILL.md) | Model-invocable or manual | Writes a Jujutsu (`jj`) change description from its diff in the repository's convention and commits reviewable changes when ready. |

## Install

Install the core collection:

```sh
npx skills@latest add lonlydwolf/wolfkit
```

Or select specific skills:

```sh
npx skills@latest add lonlydwolf/wolfkit --skill at-a-glance --skill request-review --skill file-pr --skill jj-commit-message
```

Choose the tools you use when prompted. Add `-g` to install globally instead of only for the current project.

## Invocation

Agents can select `file-pr` when filing a pull request and `jj-commit-message` when committing work in a Jujutsu repository. You can still invoke either by name. After updating an existing installation, refresh the host's skill list so it picks up the current invocation policy.

`at-a-glance` and `request-review` run only when invoked by name (`disable-model-invocation: true` in `SKILL.md`, paired with `policy.allow_implicit_invocation: false` in `agents/openai.yaml`). The exact command depends on the tool, for example `/request-review` in Claude Code or `/skill:request-review` in Pi.

Invoke `at-a-glance` with a task to format one reply, or with `on` and `off` to switch it for the rest of the chat, for example `/at-a-glance on` in Claude Code or `$at-a-glance on` in Codex.

## jj-commit-message from the terminal

The skill can draft a description without an interactive agent session. Send recent titles and the change's diff to a headless agent, invoke the skill by name, and hand the result to `jj describe --stdin --editor`. That opens the draft in your editor, and `jj` drops the `JJ:` notes when you save. Capture the draft first so a failed call never reaches `jj describe`. With Claude Code, for example:

```sh
draft="$({
  echo "Recent titles in this repository:"
  jj log --no-graph -r 'ancestors(@, 12) ~ @' -T 'description.first_line() ++ "\n"'
  echo "The diff:"
  jj diff -r @ --git
} | claude -p --tools "" --no-session-persistence "/jj-commit-message I wrote this change myself. The titles and the diff are on standard input.")" \
  && [ -n "$draft" ] \
  && printf '%s\n' "$draft" | jj describe --stdin --editor
```

Wrap this in a `jj` alias or shell function of your own. The skill must be installed where the agent looks for skills.

## Conventions and assumptions

For delegated work, pass the confirmed implementing model names, coordinator, completed reviewers, GitHub handle, and user-facing app with the handoff. The skills omit unknown details.

Each skill holds procedure for one kind of task rather than personal preferences (such as which version-control tool you use or which model reviews). A repository's own conventions, such as its title format or pull request template, outrank the defaults here.

In `request-review`, the reviewer needs no skill of its own: the brief carries its rules. Authors fix, the reviewer only reports, and anything still disputed after one follow-up goes to the user. It stops after its report so filing the pull request stays the user's decision.

See [AGENTS.md](../../AGENTS.md) for authoring principles and the [skill catalog](../../.claude-plugin/README.md) for registration rules.

## Sources

These skills adapt ideas from [t3dotgg/tstack](https://github.com/t3dotgg/tstack) (`sol-loop`, `file-pr`), [mattpocock/skills](https://github.com/mattpocock/skills) (`pr`, `code-review`), and [pstack](https://github.com/cursor/plugins/tree/main/pstack) (`interrogate`, `orchestrate`).
