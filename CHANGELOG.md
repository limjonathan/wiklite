# Changelog

All notable changes to wiklite. Format: dated entries, conventional-commit style.

## 2026-08-22 (S5/S6)

### S5 — Link index + resolver (`feat`)

- `link-index.ts`: incremental `LinkIndex` — notesById/rawForward patched per
  delta; backward/unresolved/graph tables rebuilt lazily via dirty flag
  (order-independent resolution regardless of scan/delta arrival order)
- Resolution precedence: exact id (with implicit `.md`) → case-insensitive full
  path → deterministic basename winner (shortest path, then lexicographic) →
  unresolved; traversal targets rejected
- `BacklinkEntry` snippets extracted from source body at link line (≤160 chars)
- `graph()`: nodes {id,title,folder,tags} + deduped resolved edges, self-links skipped
- types: GraphNode / GraphEdge / GraphData contracts for the future Sigma view

### S6 — Search service (`feat`)

- `search-service.ts`: MiniSearch wrapper — fields title/headings/body,
  title boost ×3, prefix + fuzzy(0.2), stored titles for instant hits
- Incremental lifecycle: rebuild / upsert (discard+add replace) / remove with
  known-id guard; blank-query short-circuit; `suggest()` for palette completions

### Deps

- core += minisearch ^7

### Verification

- `pnpm lint` ✓ · `pnpm typecheck` ✓ · `pnpm test` ✓ **81/81**

## 2026-08-22 (S3/S4)

### S4 — Wikilink parser (`feat`)

- `markdown/mask.ts`: length-preserving masking of fenced code blocks + inline
  code spans so all downstream scans share identical offsets
- `markdown/locator.ts`: offset→(line,column) binary-search locator for link spans
- `markdown/wikilinks.ts`: parses `[[target|alias#heading]]`, embeds `![[…]]`,
  internal markdown links `[t](x.md)` → `RawLink[]`; rejects external URI schemes;
  spans computed against masked text
- Golden-corpus style tests: alias/heading splits, multiline spans, fence/inline
  masking integration, external-link rejection, image-link exclusion

### S3 — Note parsing + ignore rules (`feat`)

- `note-parser.ts`: gray-matter frontmatter → `ParsedNote {record, links}`;
  title = fm.title ?? stem; headings/tags extracted from masked body
- `markdown/headings.ts` + `markdown/tags.ts`: ATX headings (trailing-# strip),
  frontmatter tags (string|array) + inline tags (heading lines excluded)
- `ignore-matcher.ts`: picomatch glob matcher; matches files AND ancestor dirs
  so directory walks can prune subtrees early
- `vault-fs.ts`: IO-free `VaultFs` port + `scanVault(fs, config)`. Blueprint
  mutation: physical directory walking moves to the server package (S7/S8);
  core stays IO-free per invariant #2
- `types/gray-matter.d.ts`: local declaration (no @types package exists)

### Deps / tooling

- core += gray-matter, picomatch (+ @types/picomatch)
- Biome config migrated off deprecated `recommended` field

### Verification

- `pnpm lint` ✓ · `pnpm typecheck` ✓ · `pnpm test` ✓ **63/63**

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
