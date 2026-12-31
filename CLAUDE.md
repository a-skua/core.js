# README

This repository is created with Deno.

## Testing

Run both before opening a pull request:

```sh
deno task tests        # unit tests and every JSDoc example (deno test --doc)
deno task tests:report # JSDoc and README.md examples with testscript, writes test.html
```

- `tests:report` uses [@askua/testscript](https://jsr.io/@askua/testscript). It
  runs the code blocks in JSDoc and `README.md` and writes the docs with the
  results to `test.html` (gitignored). Open it and check the examples you
  changed.
- When adding or changing a public API, add or update its JSDoc example. For an
  exported function, a `test` block (one `(arguments): expected` per line) also
  works.
- `deno test --doc` does not run `test` blocks, and `tests:report` does not run
  the unit tests (`*_test.ts`), so neither task replaces the other.
- In `README.md`, mark a `ts` block that is not meant to run with `ts ignore`.
- Add new public modules and Markdown files to the file list of `tests:report`
  in `deno.json`.
- Do not run `tests:report` in parallel with other tasks: it writes temporary
  `.testscript-*` files next to the sources.

## Pull Requests

1. Bump `version` in `deno.json` if the change is to be released.
2. Run the tests above.
3. Open the pull request. The `Test` workflow runs the same tasks and uploads
   `test.html` as an artifact, linked from a comment on the pull request (not
   for forks) and from the summary of the workflow run.

Pushing a tag publishes to JSR, so only tag after the pull request is merged.
The tag must equal `version` in `deno.json`.
