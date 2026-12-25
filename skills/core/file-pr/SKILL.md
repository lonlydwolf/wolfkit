---
name: file-pr
description: "Use whenever creating, updating, or drafting a pull request or a PR handoff bundle (title, body, verification, credits), whether asked by the user or by a task brief."
---

A good pull request description lets someone who did not follow the work answer four questions: why does this change exist, what does it change, how do we know it works, and what could go wrong if it is merged. Every line should tell the reader something they could not get faster from the diff.

## Before writing

1. Check whether an open pull request from this branch to the same base already exists. If one does, update it instead of opening another. A merged or closed one, or one to a different base, does not count.
2. Read the diff against the base branch as it is now, and the commit list. Write from the diff, not from your memory of the session.
3. Find the purpose: the original request or issue, in the requester's words.
4. Collect what was verified: commands and checks whose results you observed in this session on the final head. If the repository's checks have not been run on that head, run them now.
5. Read the repository's conventions: its CONTRIBUTING file, a pull request template if one exists, and recently merged pull request titles. A repository template outranks the structure below.

## Title

Follow the repository's title convention. Say what changes for the person affected, not which mechanism was touched.

- Weak: `fix(inspect): use strings.HasPrefix for scheme validation`
- Better: `fix(inspect): reject URLs whose scheme is not exactly https`

## Description

Use this structure. Drop a section only when it would be empty.

```markdown
<Why: one to three plain sentences. What was wrong or missing, and what this pull request does about it.>

## Summary

<The smallest view that shows the change. See below.>

## Verification

- <what was run or looked at>: <what it showed>

Not verified: <what was not checked, and why>

## Merge risk

**Reversible:** <yes, reverting is enough | no, because ...>
**Could affect:** <who or what would notice if this change is wrong>

Implemented by <implementers> | Orchestrated by <orchestrator> | Reviewed by <reviewers> | on behalf of <GitHub username> using <app>
```

### Summary

Choose the view that makes the change clear fastest, and place it next to a sentence that says what to notice:

- a short list of behavior changes, when behavior is the point;
- a before and after of output, when the result is the point;
- a `diff` sketch of a structure, call flow or file layout, when the shape changed;
- a small tree or diagram, when several parts now relate differently.

One view is usually enough. Add here what the diff cannot say: decisions that were taken and why, and any effect on people, data or installations that already exist. Do not list files or restate commit messages.

### Verification

Evidence is something observed, not something expected. Prefer a before and after:

- for visible changes, capture screenshots at native or 2x scale (never upscaled) using fixture or made-up data, cropped or annotated so the changed UI is clear rather than buried in an identical-looking full page. Open and visually inspect every generated screenshot at full size before submitting or handing off, and retake any image with clipped crops, blank renders, or incomplete repaints. For videos, place an already-uploaded asset URL alone in its own paragraph (not inside a bullet or `![](...)`) so GitHub renders a player; for a local video file to be uploaded via attachment tooling (such as `gh --attach`), use a standalone `![label](./video.mp4)` in its own paragraph (not inside a bullet and not a bare path) so the uploader rewrites it to a bare player URL in place;
- for behavior, report the command or test and its result, ideally one that fails on the base and passes on the head. If a full suite timed out under load or hit an unrelated failure before a clean rerun, report both the initial run and the targeted rerun rather than collapsing them into one clean pass;
- for text-only changes such as documentation or instructions, say what was checked (links, examples, a walkthrough). If no command or session was run, say that nothing was executed.

Weak (hides a load flake, nests a local video inside a bullet, or leaves a bare local path):
```markdown
- `npm test`: passed (all 728 tests green)
- ![demo](./demo.mp4)
```

Better (honest initial run + rerun, standalone local video for `--attach`, or bare uploaded URL):
```markdown
- `npm test` (under load): 727 passed, 1 timing flake (`redact.test.mjs`); `npm test` (quiet rerun on same head): 728 passed

![Time picker demo](./demo.mp4)
```

Never state a result you did not observe. Evidence recorded earlier, in the repository or on the pull request, may be cited as recorded there and not rerun. `Not verified:` is always present. Write "nothing known" only if that is true.

### Merge risk

Say whether merging is a two-way door (a revert undoes it) or a one-way door (something cannot be taken back: migrated or deleted data, a published release, a format or interface others now depend on). Then name who or what would notice if the change is wrong. This tells the reader how carefully to look.

### Signature

End with one signature line. When updating a PR, replace the previous agent signature. Preserve human credits. Never append a second byline, a generated-by footer or a session link.

- Credit the models that wrote the changes under `Implemented by`. Check commit trailers and the task handoff. Drafting or submitting the PR alone earns no implementation credit.
- Use `Designed by` only when a separate model produced merged design assets or specs (such as visual assets, tokens, or a checked-in design spec). Omit this segment otherwise.
- Use `Orchestrated by` for the model that coordinated the work. Omit this segment for solo work.
- Credit completed reviews of this revision under `Reviewed by`. A review request alone does not count. If no review has happened, write `Not yet reviewed` in place of the entire segment.
- List each contributor once per role, separated by commas. Use confirmed model names from the session, handoff or requester. Omit unknown details and empty segments. Never invent a role or copy example names.
- Use the requester's confirmed GitHub handle. For `using`, name the user-facing app where the work was coordinated. A model, its provider or the underlying CLI cannot establish that name. When T3 Code hosts a Claude session, write `using T3 Code`. Use `using Claude Code` only for a confirmed direct Claude Code session. Omit `using` when the app is unknown.

Example with three confirmed roles

```text
Implemented by Model A, Model B | Orchestrated by Model C | Reviewed by Model D | on behalf of @owner using T3 Code
```

## Leave out

- Tool, thread and agent setup outside the signature, and the story of how the work went.
- Results nobody observed, ticked boxes, and reassurances nobody asked for.
- Review rounds, unless a review changed a decision the reader needs to know about. Reviewers are named in the signature.

## Open it

Choose the delivery mode that matches the request:

- **Open directly:** open the pull request only if you were asked to. When referencing local images or videos, upload them with your PR tool (such as `gh pr create --body-file ... --attach ...`) rather than leaving local relative paths in a submitted PR body. Open a real pull request, not a draft, so review bots run, unless a draft was requested. Report the URL.
- **Text only:** if you were asked only for the description, return the title and body as text.
- **Handoff bundle:** when another agent or person will open the PR or upload local media, write `title.txt`, `body.md` (linking local images by relative path and any local video as a standalone `![label](./video.mp4)` paragraph for attachment upload, or a bare URL if already uploaded), and the verified attachments into one scratch directory outside the repository or in a path confirmed gitignored (so Git or Jujutsu never stages or snapshots the bundle). Report the folder path, pushed branch name, target base branch (and head/target repository if working across forks or multiple repos), verified remote head SHA, and duplicate-PR check result.

Before submitting or handing off, visually inspect every image attachment at full size for clipping, blank renders, or incomplete repaints, read the title, description and attachments once more for secrets and private details, and check every claim against the diff.
