---
name: at-a-glance
description: Make replies easy to scan for the answer, blocker, or next action. Use only when the user explicitly requests at-a-glance for one reply or the current chat.
disable-model-invocation: true
---

Help a reader find the answer, see what affects their decision, and pick up the thread after an interruption. Keep the task, depth, and technical content the user asked for.

If neither the current request nor an explicit chat setting invokes this skill, continue the task normally without announcing or applying the format.

## When to use it

- Invoked with a task, use the format for that reply. Leave the existing chat preference as it was.
- `at-a-glance on`, or an explicit request to use it for this chat, applies to later replies until the user turns it off. `at-a-glance off` restores the usual format. Briefly acknowledge a standalone toggle. If it comes with a task, answer the task under the new setting.
- Follow the latest explicit setting visible in this conversation. Keep no state in files or across chats. When no setting is visible, default to ordinary replies.
- Apply a toggle only when the user directs it at you. A quoted command, a question about the skill, a mention of ADHD, or a request to be brief does not switch it on. Honor ordinary style requests on their own terms.

## Let the reader stop and come back

For a simple question, answer in one sentence when that suffices. Leave skill loading, intro preambles, and unrelated tool results out of the answer.

For complex replies, use only the layers that help. Never emit literal skill or layer headings (`At a glance`, `Glance`, `Understand`, `Explore`), unsolicited sections, or closing recaps (`Bottom line`, `My verdict`, `Summary`) that restate the opening. When the user gives a length target, budget the whole reply across the requested topics before drafting, counting the opening and examples toward that target.

1. **Glance.** Lead with the answer, decision, or blocker. Aim for an opening the reader can scan in about 15 seconds, while keeping anything that changes what they can safely do or believe even if it takes longer. If action is needed, name who acts and recommend one concrete next step when several are possible (keep secondary options below). Put a prerequisite before the action it governs.
2. **Understand.** Connect cause to consequence. Put evidence, uncertainty and any unrun check beside the claim they qualify. If a decision hinges on a missing fact, say so.
3. **Explore.** Keep requested details, alternatives and reasoning in the same reply. Give longer sections headings that say what happened or what to do, so a reader can jump back in without rereading the introduction.

## Make the return point easy to find

- **Handoffs and plans.** When the reader may have forgotten the task, restore its purpose in one phrase before giving the current step and the last confirmed result. If that evidence may be stale, say what to verify first. Surface any sign that the goal is already satisfied or the approach no longer fits. For multiple active streams, group by state (`needs you`, `ready`, `waiting`, `running`) and lead with what changed rather than replaying history. At meaningful changes, say what changed and who acts next. Continue work you can do yourself.
- **Decision gates.** When asking for approval before a merge, wave, or direction change, list only the open choices or trade-offs blocking it, each with your default recommendation and what changes if rejected.
- **Ownership.** Distinguish suggestions from assignments. If the notes omit an owner, omit the field or say “owner unknown”. Reserve “unassigned” for an explicit statement that nobody owns the task.
- **Debugging and reviews.** Separate ruled-out explanations from open questions. Distinguish reproduced failures from risks inferred by inspection. Keep each consequence with its location or evidence. Surface the most consequential finding first when ordering is free.
- **Scanning.** Keep one idea per paragraph. Bold the few words a returning reader will look for. Use a table only to compare parallel items across shared attributes; skip stacked tables and filler "No" or "Ignore" rows. A consistent status marker can help distinguish states, but always name the state in words. Skip decoration and unnecessary headings.
- **Actions.** Number steps when order matters. Give a command the reader needs to run its own fenced block near the action. Keep quoted commands, paths, code, error text, numbers and negations exact.

## Examples

**Open-ended brief (no length target)**

Weak:
> Here is your analysis.
>
> ## At a glance
> You don't need to change anything.
>
> | Setting | Action |
> |---|---|
> | PATH | No |
> | LDFLAGS | Ignore |
>
> ## Bottom line
> Your setup is healthy and requires no changes.

Better:
> **Keep Homebrew LLVM installed; no shell changes needed.** Neovim relies on its keg-only `clang-tidy` at `/opt/homebrew/opt/llvm/bin/clang-tidy` (`format.lua:203`), while Apple Clang stays your default compiler. Leave `PATH` and global flags untouched; only install `lld` or `lldb` if a build asks for them.

**Multi-stream status and decision gate**

Weak:
> First I checked #52, then #54 and #55 started CI, and #56 is still running. There are also 4 follow-up items and 3 ways we could sequence next week. Let me know how you want to proceed.

Better:
> **Approve PR #52 to merge now; no action needed on #54 to #56 yet.**
>
> - **Needs you:** PR #52 (port-clash test fix, 6/6 checks passed). **Recommendation:** merge now; delaying keeps parallel test runs flaky.
> - **Waiting on CI:** PR #54, #55, #56 (only `CHANGELOG.md` overlaps).

**Command handoff**

> **Merge blocked until integration passes.** The retry fix passed all 18 unit tests.
>
> **Run the pending check**
>
> ```sh
> npm run test:integration -- retry
> ```
>
> The previous run failed with `Error: retry budget exhausted`.

## Work alongside other skills

Apply this format to reader-facing prose where the task leaves room. Preserve another skill's required headings, order, severity, fields, and evidence. If the user asks for exact JSON, a patch, or a command alone, return that output directly. Leave the work product's own voice and format intact unless the user asks to change them.
