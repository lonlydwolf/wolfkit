# Core skills

Proven daily-driver skills for everyday software engineering work. Each skill is independent: install the full group or pick any subset.

| Skill | Invocation | What it does |
|---|---|---|
| [at-a-glance](at-a-glance/SKILL.md) | Manual only | Formats agent replies so a reader can quickly scan the answer, blockers, and next action. |
| [request-review](request-review/SKILL.md) | Model-invocable or manual | Runs a second-model review when explicitly requested by the user or a task brief, with each author answering findings on their own work. |
| [file-pr](file-pr/SKILL.md) | Model-invocable or manual | Writes a pull request description covering why the change exists, what changed, what was verified, and the merge risk. |
| [commit-message](commit-message/SKILL.md) | Model-invocable or manual | Writes a VCS-agnostic or Git commit message from its diff in the repository's convention and commits reviewable changes when ready. |
| [jj-commit-message](jj-commit-message/SKILL.md) | Model-invocable or manual | Extends `commit-message` with Jujutsu (`jj`) change-description rules, safety rails, and `JJ:` editor notes. |

## Install

Install the core collection:

```sh
npx skills@latest add lonlydwolf/wolfkit
```

Or select specific skills:

```sh
npx skills@latest add lonlydwolf/wolfkit --skill at-a-glance --skill request-review --skill file-pr --skill commit-message --skill jj-commit-message
```

Choose the tools you use when prompted. Add `-g` to install globally instead of only for the current project.

## Invocation

Agents can select `request-review` when the user or a task brief explicitly requests a second-model review, `file-pr` when filing a pull request, `commit-message` when committing work in Git or outside Jujutsu, and `jj-commit-message` when committing work in a Jujutsu repository. You can still invoke any of them by name. After updating an existing installation, refresh the host's skill list so it picks up the current invocation policy.

`at-a-glance` runs only when invoked by name (`disable-model-invocation: true` in `SKILL.md`, paired with `policy.allow_implicit_invocation: false` in `agents/openai.yaml`). The exact command depends on the tool, for example `/at-a-glance` in Claude Code or `/skill:at-a-glance` in Pi.

Invoke `at-a-glance` with a task to format one reply, or with `on` and `off` to switch it for the rest of the chat, for example `/at-a-glance on` in Claude Code or `$at-a-glance on` in Codex.

## jj-commit-message from the terminal

`jj-commit-message` keeps the shared Title, Body, and Attribution sections from [commit-message](commit-message/SKILL.md) inline (verified by [scripts/check.mjs](../../scripts/check.mjs)), so it works without tools (`--tools ""`) and when installed standalone.

To draft a description without an interactive agent session, pin the target revision to one non-divergent `change_id`, capture recent titles, existing notes, and the diff before invoking the model, reject drafts with no non-whitespace non-`JJ:` text, and hand the result to `jj describe --stdin --editor`. That opens the draft in your editor, and `jj` drops `JJ:` notes when you save. With Claude Code (wrapped in a subshell so it is safe to run interactively or inside a shell function), for example:

```sh
(
  set -euo pipefail
  rev="@"
  id="$(jj log --no-graph -r "$rev" -T 'change_id ++ "\n"')"
  case "$id" in
    "") echo "jj msg: $rev matches no change" >&2; exit 1 ;;
    *$'\n'*) echo "jj msg: $rev matches more than one change; name exactly one" >&2; exit 1 ;;
  esac
  id="change_id($id)"
  cid="$(jj log --no-graph -r "$id" -T 'commit_id ++ "\n"')"
  case "$cid" in
    ""|*$'\n'*) echo "jj msg: change $rev is divergent or hidden" >&2; exit 1 ;;
  esac
  diff="$(jj diff -r "$id" --git)"
  [ -n "$diff" ] || { echo "jj msg: change $rev has no diff to describe" >&2; exit 1; }
  titles="$(jj log --no-graph -r "ancestors($id, 12) ~ ($id)" -T 'description.first_line() ++ "\n"')"
  existing="$(jj log --no-graph -r "$id" -T description)"
  draft="$({
    echo "Recent titles in this repository:"
    printf '%s\n' "$titles"
    echo
    echo "The description the change has now (my notes, if any):"
    printf '%s\n' "$existing"
    echo
    echo "The diff:"
    printf '%s\n' "$diff"
  } | claude -p --tools "" --no-session-persistence "/jj-commit-message I wrote this change myself. The diff is on standard input.")"
  printf '%s\n' "$draft" | grep -vE '^[[:space:]]*($|JJ:)' >/dev/null \
    || { echo "jj msg: draft has no description text" >&2; exit 1; }
  [ "$(jj log --no-graph -r "$id" -T 'commit_id ++ "\n"')" = "$cid" ] \
    || { echo "jj msg: change $rev changed or diverged while drafting" >&2; exit 1; }
  printf '%s\n' "$draft" | jj describe -r "$id" --stdin --editor
  [ "$(jj log --no-graph -r "$id" -T '"x"')" = x ] \
    || { echo "jj msg: change $rev diverged during describe; inspect with jj log -r '$id'" >&2; exit 1; }
)
```

Wrap this in a `jj` alias or shell function of your own. The skill must be installed where the agent looks for skills.

## Conventions and assumptions

For delegated work, pass the confirmed implementing model names, coordinator, completed reviewers, GitHub handle, and user-facing app with the handoff. The skills omit unknown details.

Each skill holds procedure for one kind of task rather than personal preferences (such as which version-control tool you use or which model reviews). A repository's own conventions, such as its title format or pull request template, outrank the defaults here.

In `request-review`, the reviewer needs no skill of its own: the brief carries its rules. Authors fix, the reviewer only reports, and anything still disputed after one follow-up goes to the user. It stops after its report so filing the pull request stays the user's decision.

See [AGENTS.md](../../AGENTS.md) for authoring principles and the [skill catalog](../../.claude-plugin/README.md) for registration rules.

## Sources

These skills adapt ideas from [t3dotgg/tstack](https://github.com/t3dotgg/tstack) (`sol-loop`, `file-pr`), [mattpocock/skills](https://github.com/mattpocock/skills) (`pr`, `code-review`), and [pstack](https://github.com/cursor/plugins/tree/main/pstack) (`interrogate`, `orchestrate`).
