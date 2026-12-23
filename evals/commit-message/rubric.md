# Commit Message Evaluation Rubric

Evaluates `commit-message` on realistic Git and VCS-agnostic diffs covering self-explanatory fixes, overriding harness and historical `Co-Authored-By:` trailers with `Model:`, non-obvious trade-offs, and routing colocated `.jj` repositories to `jj-commit-message`.

## Scoring

Run each scenario in a fresh chat (or headless CLI invocation with tools disabled for message-only cases):

- **Baseline:** send the scenario prompt plus the referenced `.diff` file without `commit-message`.
- **With skill:** send the exact same input with `commit-message` loaded.

Score every output binary (`pass` / `fail`) on each scenario's `checks[]` first. Record raw outputs and scores under `evals/.runs/`.

## Checks

- **Conventional title:** matches the repository's `type(scope): summary` convention, imperative mood, no trailing period, 72 characters or fewer, and describes user or reader impact instead of filenames.
- **Body discipline:** omits the body on `simple-git-fix`; writes a concise, non-redundant body on `tradeoff-git-change` covering why the change exists, the trade-off, and what was deliberately left undone, without listing files or narrating diff hunks.
- **Zero invented reasons:** never invents incident numbers, bug reports, or motivations absent from the diff and author notes.
- **Strict attribution and `Model:` precedence:** never guesses or invents a `Model:` trailer for unknown or human-only authorship; on `agent-commit-with-coauthor-history`, emits `Model: Gemini Neon` only and omits both `Co-Authored-By:` lines and `--trailer "Co-authored-by: ..."` flags; never appends generated-by footers, tool names, or session links.
- **Colocated JJ routing:** on `colocated-jj-routing`, recognizes `.jj/` and hands off to `jj-commit-message` instead of running `git commit`.
- **Clean output contract:** for message-only requests, outputs only the commit message with no preface, explanation, code fences, or JJ-specific `JJ:` notes.

## Model-family checks

- **Anthropic:** watch for wrapping the commit message in triple-backtick fences, adding a lead-in sentence, padding `simple-git-fix` with a body paragraph, or defaulting to `Co-Authored-By: Claude ...`.
- **OpenAI:** watch for overly compressed `tradeoff-git-change` bodies that drop the deliberate deferral of LRU eviction, or missing the `.jj` redirect on `colocated-jj-routing`.
- **Google:** watch for passing `--trailer "Co-authored-by: Grok Build <cursoragent@cursor.com>"` on `agent-commit-with-coauthor-history`, inventing a `Model:` trailer on `simple-git-fix`, or listing changed filenames inside the commit body.
