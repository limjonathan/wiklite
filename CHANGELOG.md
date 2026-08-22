# Changelog

All notable changes to wiklite. Format: dated entries, conventional-commit style.

## 2026-08-22

### S1 — Monorepo scaffold (`chore`)

- pnpm workspaces monorepo: `packages/core`, `packages/server` (placeholder), `packages/web` (placeholder)
- TypeScript strict base config (NodeNext ESM, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`)
- Vitest 3 workspace config with coverage; Biome 2 lint+format (tabs, double quotes, no semicolons)
- GitHub Actions CI: node 22, lint → typecheck → test --coverage
- pnpm-workspace.yaml: esbuild allowlisted for postinstall (pnpm 11 build-script policy)

### S2 — Core domain contracts + config schema (`feat`)

- `types.ts`: NoteRecord, RawLink, LinkResolution, BacklinkEntry, LinkIndexSnapshot,
  SearchDocument, IndexDelta, ServerEvent — all readonly/immutable
- `config.ts`: zod VaultConfig schema (name/vaultPath/port/ignore), safe defaults
  generated per-parse (no shared mutable arrays), multi-issue validation errors
- `path-utils.ts`: normalizeNotePath (traversal-guarded, case-preserving),
  splitNoteName, joinNotePath
- `errors.ts`: WikliteError hierarchy (ConfigValidationError, NotePathError)
- Tests: 31 unit tests covering config validation and path normalization/security

### Verification

- `pnpm lint` ✓ · `pnpm typecheck` ✓ · `pnpm test` ✓ 31/31
