---
name: land-prs
description: Verify parallel branches or open pull requests together, wire cross-branch integration glue, triage review threads, gate on human merge approval, and clean up checkouts after landing.
disable-model-invocation: true
---

Verify that finished branches or pull requests work cleanly together, resolve cross-branch integration glue and review feedback, obtain explicit merge approval, land in order, and retire temporary checkouts.

## Authority

Never merge a pull request or push destructive branch updates without explicit user authorization. Do not mutate an active worker's workspace directly; use an isolated checkout for combined trials or manual verification builds.

## 1. Verify each candidate independently

Before combining or merging any branch or PR:

- Confirm the PR or remote branch head SHA matches the reviewed commit (not an unreviewed follow-up or stale SHA).
- Check that visual attachments are sharp, cropped to what changed, and free of private data, and confirm any required manual live checks have passed.
- Inspect CI failures directly: distinguish infrastructure cancellations (such as runner capacity) from real test failures, and never merge past an unexplained failure.

## 2. Run a combined integration check and wire missing glue

When landing 2 or more parallel branches or PRs (or combining parallel worker branches into one PR):

1. Assemble the candidate heads in a temporary isolated checkout or throwaway branch.
2. Inspect explicitly for **cross-branch integration glue** that isolated workers could not touch due to file fences: new test or eval commands missing from CI workflows, new modules or skills missing from manifests/catalogs (such as `.claude-plugin/marketplace.json`), root READMEs, or duplicate changelog entries.
3. Add any needed glue commit and run the repository's full check and test suite on the **combined** tree instead of trusting isolated branch green checks.
4. Decide and record where the verified glue will land before discarding any temporary trial tree: keep it on the combined PR branch when merging local branches into one PR, or assign it explicitly to the final dependent PR or a dedicated follow-up glue PR in the merge order when landing separate PRs.
5. If the user needs a live manual check (for example a local app build), build it from the temporary checkout without dirtying worker workspaces.
6. Discard temporary trial commits or throwaway checkouts before instructing workers to rebase, so VCS never drags a stale trial commit into conflicts.

## 3. Triage external and bot review comments

When automated reviewers or human comments arrive on a PR:

- Read every open review thread and sort findings into **worth taking** (real correctness, security, edge-case, or clarity wins) vs. **skip with reason** (explicitly out of scope, unsupported platform, or unjustified complexity).
- Present the triage clearly (or, when authorized, apply the quick wins with regression tests, re-run full checks, reply concisely to every thread explaining what was fixed or skipped, and resolve all handled threads).

## 4. Gate on human merge approval

Right before asking to merge, surface only what affects the user's decision:

- Remaining product or technical trade-offs.
- Proposed merge order when PRs overlap shared files (such as `CHANGELOG.md` or shared manifests).
- Any checks that were not run or relied on infrastructure retries.

Wait for explicit user authorization before merging.

## 5. Merge in order, verify `main`, and clean up

1. Merge one PR at a time in dependency/conflict order, pinning each merge to the exact reviewed and approved head SHA (re-check the PR head right before merging and pass the head-SHA guard supported by your merge tool, such as an expected-head-SHA parameter or `--match-head-commit`; stop if the head moved). If a later PR develops a conflict after an earlier merge, rebase it onto updated `main`, re-verify checks on the new head, wait for green CI, and pin the merge to that verified head SHA.
2. Confirm updated `main` matches the tested state and that linked issues closed as expected.
3. Before removing any worker or temporary worktree/workspace, verify it has no uncommitted or unmerged tracked changes **and** inspect its gitignored files (for example `git status --ignored --short` or known artifact folders such as `.runs/` or scratch outputs). Keep or move any non-reproducible ignored artifacts (or flag them and wait for the user) before deleting the directory, because `git worktree remove` and directory cleanup delete ignored files without warning. Only then retire clean, merged checkouts (`git worktree remove` or `jj workspace forget` + directory removal) and note any post-merge repo settings to update (such as marking a new CI job as a required check).

## Weak vs. Better

**Example 1: Trusting isolated green branches vs. combined trial + landed glue**

Weak:
> Both `feat/foundation` and `feat/evals` had zero file conflicts and passed their own tests, so I cherry-picked both and merged immediately. (Result: `evals/` never runs in `.github/workflows/check.yml` and the new skill is missing from `marketplace.json`.)

Better:
> Combined `feat/foundation` and `feat/evals` onto the combined PR branch `feat/phase2` (zero conflicts), added one glue commit on `feat/phase2` registering `mine-threads` in `.claude-plugin/marketplace.json` and wiring `node evals/check.mjs` into `.github/workflows/check.yml` (so the glue lands with the PR instead of being discarded with a throwaway trial), ran all four suites on the combined tree (`npm run check`, 25/25 validator tests, 5/5 eval suites, 24/24 eval tests), and waited for approval before merging.

**Example 2: Unfiltered bot-comment churn vs. structured triage and clean closeout**

Weak:
> CodeRabbit left 11 comments, so I implemented all 11 including Windows batch shims we cannot test, left the threads unresolved, merged, and left 3 temporary worktrees sitting on disk.

Better:
> Triaged 11 CodeRabbit threads: applied 7 real edge-case fixes with regression tests, skipped 4 with explicit reasons (untested Windows shims, dotfile `.DS_Store` false positives, unused setext headings), replied and resolved all 11 threads, merged once CI passed on the new head, verified `main`, checked for gitignored artifacts, and removed both clean worktrees.
