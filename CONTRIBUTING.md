# Contributing to wiklite

Thanks for wanting to help. wiklite is small on purpose — plain files in,
plain files out — so the bar for new dependencies is high.

## Setup

```bash
pnpm install
pnpm lint && pnpm typecheck && pnpm test
pnpm build                       # builds every package and the npm CLI bundle
```

`pnpm build` produces `dist/cli.js` plus `dist/web`; run it locally with:

```bash
./dist/cli.js serve /path/to/a/test/vault --port 8080
```

## What CI enforces

`.github/workflows/ci.yml` runs on every push and pull request:

1. `pnpm install --frozen-lockfile`
2. `pnpm lint` (Biome)
3. `pnpm typecheck`
4. `pnpm test --coverage`
5. `pnpm audit --audit-level high`
6. `pnpm build`

Green means green — do not merge with a skipped step.

## Code conventions

Full notes live in [AGENTS.md](AGENTS.md). The short version:

- `packages/core` stays pure: no Node built-ins, no DOM, no IO.
- Immutability everywhere — new objects, never mutations; `readonly` on types.
- Files stay focused; extract before you reach 400 lines.
- Validate external input with zod at the boundary.
- Relative imports need `.js` extensions (NodeNext ESM).
- No secrets, ever. Configuration comes from arguments and environment.

## Tests

- Default Vitest environment is `node`; DOM tests opt in per file with
  `// @vitest-environment jsdom`.
- Bug fixes come with a failing test first.
- Never weaken a test to make a build pass.

## Commits and pull requests

Conventional commits: `feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`,
`perf:`, `ci:`.

A good PR explains **why**, lists what changed, and includes the verification
you ran. Screenshots help for UI changes.

## Releasing

Maintainer only:

```bash
pnpm lint && pnpm typecheck && pnpm test
pnpm version 0.1.0        # bumps, tags
git push --follow-tags
```

The `release` workflow publishes to npm using trusted publishing (OIDC) when a
`v*` tag is pushed. The tag must match `package.json` or the workflow fails.

## Security

Report vulnerabilities privately — see [SECURITY.md](SECURITY.md).
