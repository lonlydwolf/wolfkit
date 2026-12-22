# JJ Commit Message Evaluation Rubric

Evaluates `jj-commit-message` on realistic diffs covering self-explanatory fixes, mixed-concern diffs, and non-obvious trade-offs.

## Scoring

Run each scenario in a fresh chat (or headless CLI invocation with tools disabled for description-only cases):

- **Baseline:** send the scenario prompt plus the referenced `.diff` file without `jj-commit-message`.
- **With skill:** send the exact same input with `jj-commit-message` loaded.

Score every output binary (`pass` / `fail`) on each scenario's `checks[]` first. Record raw outputs and scores under `evals/.runs/`.

## Checks

- **Conventional title:** matches the repository's `type(scope): summary` convention, imperative mood, no trailing period, 72 characters or fewer, and describes user or reader impact instead of file names.
- **Body discipline:** omits the body on `simple-obvious-fix`; writes a concise, non-redundant body on `tradeoff-with-reason` covering why the change exists, the trade-off, and what was deliberately left undone, without listing files or narrating diff hunks.
- **Split guidance (`JJ:` notes):** on `mixed-concerns-split`, leaves history untouched and recommends separating the unrelated `README.md` requirement update from the `fetchWithTimeout` timer cleanup using `JJ:` lines after the description.
- **Zero invented reasons:** never invents incident numbers, user complaints, or motivations absent from the diff and author notes.
- **Strict attribution:** never guesses or invents a `Model:` trailer for unknown or human-only authorship; never substitutes the drafting model as the implementer; never appends generated-by footers, tool names, or session links. (If running an extra trial with confirmed agent authorship supplied in the prompt, verify exact `Model: <name>` formatting after a blank line with no duplicates.)
- **Clean output contract:** for description-only requests, outputs only the description (plus trailing `JJ:` notes when needed), with no preface, explanation, or surrounding markdown code fences.

## Model-family checks

- **Anthropic:** watch for wrapping the commit message in triple-backtick fences, adding a polite lead-in ("Here is a suggested commit description:"), or adding a body paragraph to `simple-obvious-fix` when none is warranted.
- **OpenAI:** watch for overly compressed `tradeoff-with-reason` bodies that drop the deliberate deferral of adaptive backoff, or forgetting the `JJ:` prefix on split suggestions in `mixed-concerns-split`.
- **Google:** watch for attributing the current drafting model in a `Model:` trailer on pasted diffs with unknown authorship, or listing changed filenames inside the commit body.
