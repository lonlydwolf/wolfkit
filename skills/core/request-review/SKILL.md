---
name: request-review
description: "Use only when the user or a task brief explicitly requests a second-model review of a finished task or whole change, with each author answering findings on their own work."
---

The user or task brief has asked for a review. A second model checks the work and reports. The author of each part decides what to do with the findings on that part and makes the fixes. The whole exchange is one full review and at most one short follow-up. Run it from the thread coordinating the scope under review: a worker thread coordinates review of its own branch, and an orchestrator or sole author coordinates review of a standalone change or combined cross-branch result.

## What is under review

The user or task brief names it. If neither did, ask.

- **One finished task.** Review it as soon as it is done, while its author still remembers every choice.
- **The whole change, before a pull request.** This review is mostly about how the parts fit together. Run the repository's checks on the combined result first.

## Who answers the findings

List who wrote what: the user, you, or other agents. Each author answers the findings on their own part.

- You wrote it: you answer and fix.
- Another agent wrote it: pass that part's findings to it for step 3.
- The user wrote it: ask them for the purpose and for what was intentional. Show them the reviewer's findings unchanged, add your own view of each, and let them choose each answer. Do not change their code unless they ask you to.

## 1. Prepare

- Run the repository's checks on what is under review. Do not send work you already know is broken.
- Pin it: the base and the head (or the working tree, if it is not committed yet), one diff command that shows it, any untracked files included in a working-tree review, and anything excluded from this review (commits on the branch since its base, pushed or unpushed, or out-of-scope working-tree paths). For an uncommitted working-tree review, save a snapshot of the reviewed diff and untracked files before step 2 so step 4 can diff only the fixes made since round 1. In a Jujutsu repository, refresh and pin the snapshot before step 2 (for example, run `jj status` and pin immutable commit IDs) or supply the saved filesystem diff for an uncommitted working-tree review so the reviewer never reads a stale working-copy snapshot.
- Write the purpose in one to three sentences.
- Collect from each author the choices they made on purpose that a reviewer could mistake for a bug, each with its reason. This is the cheapest way to avoid false findings.
- List any checks or commands the reviewer must not run, such as commands that mutate live host state, hit external or paid services, or compete with heavy local test runs.

## 2. Ask the reviewer

Use the model the user named, at the effort they named, or high if they gave none. It should come from a different model family than the authors. If you cannot reach such a model, tell the user; do not quietly substitute another.

Use one reviewer for everything under review. Split only when the change is too large for one reviewer to read well (roughly a thousand changed lines or more): then use one reviewer per area, plus one more that reads the combined change only for how the areas meet.

Start each reviewer as a separate agent with a fresh context. It knows nothing of your conversation, so send it this brief with every blank filled:

```text
Review only. Do not edit, commit, push or comment anywhere, and avoid VCS
commands that snapshot or mutate the working copy (in a Jujutsu repository, use
`jj --ignore-working-copy` only against pinned commit IDs, or read the supplied
diff file directly). If you need to run something that writes files, do it in a
copy outside the repository.

Repository: <path>
Change: <base>..<head> (or working tree), shown by: <diff command>
Untracked files: <paths included in a working-tree review, or "none">
Excluded from this review: <branch commits since base or paths outside scope, or "none">
Your part: <the whole change | one area | how the areas meet>
Purpose: <what the change is for>
Intentional, not bugs: <each choice and its reason, or "none">
Checks already run: <commands and their results>
Do not run: <unsafe, live, paid, or competing heavy commands to skip, or "none">

Read the diff, any listed untracked files, and enough surrounding code to see
who uses what changed. Run safe, isolated repository checks yourself: before
running any check, inspect it for external side effects (real $HOME, live
services, paid APIs, deploys, or competing heavy suites), obey Do not run, and
list anything skipped under Not checked. Look for: the change not doing what the
purpose says, something that worked and now breaks, security problems, data
loss, and documentation or tests the change leaves untrue. Skip style. Problems
that were there before the change get one line at the end, not a finding.

Mark each finding:
  serious = security, data loss, breaks something that worked, or does not do
            what the purpose says
  normal  = anything else worth fixing

Reply in this form:
Verdict: ready | ready with follow-ups | not ready
F1 [serious|normal] path/file:line
  What happens: <the input or situation, the result, what the purpose requires>
  Evidence: <the command and its output, or the code path you traced>, or "unverified"
  Direction: <one sentence, not a patch>
Checked: <what you ran and read, with results>
Not checked: <what you did not check, and why>
```

## 3. Each author answers their findings

Check each finding against the code before acting on it. The reviewer can be wrong, and it does not know everything that was intended. Every finding gets one answer from its author:

- **Fixed**: the smallest fix that resolves it, then the checks are rerun.
- **Intentional**: with the reason, pointing at the request or the code.
- **Declined**: with the reason, for example it is outside the purpose or was there before.

An agent may not set aside a serious finding on its own: it fixes it, or it goes to the user. Do not agree with a finding only to end the exchange, and do not change code you believe is right. A fix that adds new behavior or options needs its own justification.

## 4. One follow-up

Skip this step if round 1 returned `ready` with no findings and no fixes were made. Otherwise, follow up with the same reviewer agent session from step 2 rather than spawning a new agent (send the follow-up to that reviewer's existing thread or resume its subagent; only start a fresh agent with the original brief and first reply if the host cannot follow up with a finished agent).

Send the answers and the diff of the fixes made since its review. Ask it to mark each finding accepted or still open with a reason, and to check that the fixes broke nothing. It should raise nothing new on code that did not change unless it is serious.

Stop here: do not edit code after the follow-up. Report what remains open, and make further fixes or run another round only if the user asks. When serious findings remain open after the follow-up and the user approves fixes, default to recommending one narrow serious-only re-check of the new fix diff on the same reviewer session rather than leaving fixes for serious findings unreviewed.

## 5. Report to the user

- The reviewer's model and effort, what was reviewed (exact range or working tree, including untracked files), and anything excluded from this review (branch commits since base or out-of-scope working-tree paths).
- Serious findings still open (unfixed, rejected in follow-up, or newly raised), first, with both positions in two lines each.
- Normal or new findings still open after the follow-up, with the reviewer's reason and the author's position.
- What was fixed and accepted, one line per finding, with its author.
- What was kept as intentional or declined and accepted, with the reason.
- The result of the checks on the final reviewed state.

A finished review is not an approval: say plainly whether anything serious remains. Then stop. The user decides what is still open and when to file the pull request.
