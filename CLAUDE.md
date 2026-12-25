# Claude Code Project Instructions — auren-storefront

@AGENTS.md

## Operating rules

- Read and follow this module's [`AGENTS.md`](AGENTS.md) and the canonical parent policy.
  Inside the parent checkout it is at `../../AGENTS.md`; otherwise use
  <https://github.com/ChamathDilshanC/auren/blob/main/AGENTS.md>. If the import is
  unavailable, open the files directly.
- Read the bundled Next.js docs (`node_modules/next/dist/docs/`) before using a Next.js
  API. The installed version differs from training data.
- Follow the source header, author/date and TSDoc standards for every changed file.
- Follow the branching, validation, documentation, commit, PR, safe-merge and branch
  preservation policies. Add no `Co-authored-by` or generated-by trailers.
- Run all four gates (`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`) before
  committing, and report their real results.
- Verify visual changes in a real browser (Claude in Chrome) at desktop and phone widths.
- If instructions conflict, investigate and report before proceeding.
