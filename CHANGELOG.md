# Changelog

All notable changes to wiklite. Format: dated entries, conventional-commit style.

## 2026-12-10 (v0.1.0 — public release)

### feat — publishable npm package

- root package is now the published artifact: `wiklite` with
  `bin: { wiklite: "./dist/cli.js" }`, `files: [dist, README, CHANGELOG, LICENSE]`,
  repository/homepage/bugs metadata and `publishConfig.access: public`
- `scripts/build-cli.mjs` bundles the server (with `@wiklite/core` inlined) to a
  single 119 kB `dist/cli.js` and copies the built web app to `dist/web`;
  `pnpm build` runs it after the workspace builds
- runtime deps moved to the root package (fastify, @fastify/static,
  @fastify/websocket, chokidar, zod, gray-matter, minisearch, picomatch)
- packaged tarball is 372 kB, contains no sources, tests, env files or maps

### fix — `npx wiklite` exited silently

- the CLI decided it was the entry point by string-matching
  `import.meta.url` against `path.basename(process.argv[1])`, which fails when
  launched through a `node_modules/.bin` symlink; it now compares real paths

### fix — packaged app served no UI

- `defaultWebDistDir` looked only in the monorepo layout; it now probes
  `<dist>/web` (published) then `../../web/dist` (source checkout)

### security — hardening pass

- **DNS rebinding**: requests whose `Host` is not `localhost`, `127.0.0.1` or
  `[::1]` get `403`; this closes the one realistic remote attack on a
  localhost-only server
- **symlink escape**: every read/write/delete resolves the real path of the
  deepest existing ancestor and rejects anything outside the vault root
  (internal symlinks still work)
- response headers on every route: CSP (no inline script, `frame-ancestors
  'none'`), `X-Content-Type-Options`, `X-Frame-Options: DENY`,
  `Referrer-Policy: no-referrer`, COOP/CORP, `Permissions-Policy`
- request body limit (2.1 MB) and note-id length cap (512) enforced before
  routing; 4xx framework errors now return a generic body instead of internals
- 8 new tests: host guard, security headers, oversized id/body, symlink escape
  refused, internal symlink allowed, nested create

### chore — dependency audit to zero

- `@fastify/static` 8.3.0 → 10.1.10 (path traversal + route-guard advisories)
- `fastify` 5.12.1 → 5.12.8, `zod` 4.4.3 → 4.6.7, `@fastify/websocket` →
  11.3.8, `vitest` 3 → 4.1.12, `vite` → 7.3.7
- pnpm overrides pin patched `ws`, `fast-uri`, `js-yaml`, `brace-expansion`,
  `cross-spawn`, `minimatch`, `glob`, `source-map-js`
- `pnpm audit` now reports **0 vulnerabilities** (was 3 critical / 24 high)

### chore — coverage actually measured

- `pnpm test -- --coverage` silently ran without coverage; added
  `@vitest/coverage-v8@4.1.12` (matching vitest) and a `test:coverage` script
- CI now uses it, with thresholds: core ≥90% statements / 80% branches,
  server ≥70% / 55%
- current: core 94.8% statements, server 75.4%

### ci — release pipeline

- `ci.yml` adds `pnpm audit --audit-level high`, `pnpm build`, and a real
  package smoke test (pack → install → run the installed bin)
- new `release.yml` on `v*` tags: verifies the tag matches `package.json`, runs
  the gates, publishes with npm trusted publishing (OIDC, no stored token),
  then creates a GitHub release

### docs

- new `SECURITY.md` — threat model, defences, known limits, private reporting
- new `CONTRIBUTING.md` — setup, CI gates, conventions, release steps
- README: npm install path, security section, roadmap updated, badge
- data-URI favicon so the app makes zero failing requests under CSP

### Verification

- `pnpm lint` ✓ · `pnpm typecheck` ✓ · `pnpm test:coverage` ✓ **152/152** ·
  `pnpm build` ✓ · `pnpm audit` ✓ 0 vulnerabilities
- packed tarball installed into a clean `npm` project: `wiklite` prints usage,
  `wiklite serve <vault>` serves the UI, `/api/health` 200, `Host: evil.example`
  403, traversal id 400
- browser-verified against the **packaged** build under the new CSP: note tree,
  CM6 editor, tags, backlinks, preview with clickable wikilinks, palette content
  search — zero console errors

## 2026-12-10 (seed note)

### docs — `docs/seed-note.md` (`docs`)

- Vault-ready note documenting every capability, written to demo itself: the
  features it describes are exercised on the page
- Covers writing/autosave, wikilink syntax + resolution order, palette search,
  backlinks, graph view, file/git model, keyboard map, HTTP API, and an explicit
  **Limitations** section (embeds unrendered, no mobile layout, localhost-only,
  no rename-rewrite, heading anchors not scrolled, typo tolerance by length)
- Two accuracy fixes made during verification: removed a `[[#Linking]]` example
  (heading-only links are plain text, not supported) and softened
  `[[Note#Heading]]` from "link to a heading" to "names a heading"
- Screenshot at `docs/screenshots/seed-note.png`; README links the note

### Verification

- Rendered in the running app: 11 h2 sections, 4 tables, 2 code blocks,
  blockquote, wikilink anchors, 3 tag chips (#wiklite #guide #demo)
- Confirmed code fences are not linkified (`[[not-a-link-inside-code]]` stayed
  literal) and backticked syntax in the docs is not indexed — the note yields
  exactly 2 real links, both intentionally unresolved
- `q=demo` finds the note via its inline tag

## 2026-12-10 (P0 — honesty gaps closed)

### feat — full-text search reachable from the UI (`feat`)

- Palette now queries `/api/search` (debounced 140 ms, ≥2 chars) and merges
  content hits ahead of client-side title matches, labelled `<path> · content`
- Previously `/api/search` was implemented server-side but **never called** —
  the palette only fuzzy-matched titles

### feat — rendered markdown preview (`feat`)

- `source` / `preview` toggle in the note header, persisted in localStorage
- `lib/markdown.ts`: marked (GFM) → DOMPurify sanitize; forbids `style`,
  `form`, `input`, `button` tags and `style`/`onerror`/`onload` attributes
- `lib/wikilink-text.ts`: pure wikilink→segment splitter (unit-tested) handling
  aliases, `#heading` anchors and embeds
- `lib/preview-linkify.ts`: DOM tree-walk converting `[[…]]` into clickable
  anchors, skipping `code`/`pre`/`a` subtrees so fenced links stay literal
- Switching to preview flushes a save first (`vault.flushSave`), then the
  editor unmounts — no unsaved edits can be lost across the toggle
- `vault.tsx`: added `docSourceRef` + `flushSave()`; `EditorPane` registers its
  doc reader and delegates saving through one code path

### feat — tags are searchable (`feat`)

- `SearchService` now indexes a `tags` field alongside title/headings/body, so
  `#pkm` and frontmatter tags match (previously invisible to search)

### fix — palette could not be closed by keyboard (`fix`)

- Escape was only bound to the input; once focus moved to `body` the palette was
  stuck open and blocked all clicks. Now a window-level listener closes it
- Verified in-browser with focus explicitly blurred

### fix — preview wikilinks never rendered (`fix`)

- `dangerouslySetInnerHTML` plus a post-render effect gave two owners of the same
  DOM: React re-applied the HTML and discarded the linkified anchors. Replaced
  with a single effect that sets `innerHTML` and linkifies together

### test

- Added jsdom environment for DOM tests (`// @vitest-environment jsdom`, jsdom dep)
- New coverage: wikilink splitting (10), markdown sanitization + linkify (9),
  tag indexing (1)

### Verification

- `pnpm lint` ✓ · `pnpm typecheck` ✓ · `pnpm test` ✓ **144/144**
- Browser-verified: preview renders GFM (headings/lists/tables/code), wikilinks
  become anchors and navigate, palette finds a body-only word (`draws` → Graph),
  Escape closes with focus on `body`, source⇄preview round-trip preserves content

## 2026-08-22 (README + publish)

### docs — README beautified (`docs`)

- Hero screenshot (editor three-pane) + graph screenshot in `docs/screenshots/`
- Centered header with badges (CI, AGPL license, node ≥22)
- "Why" positioning vs Logseq/Foam/SiYuan, feature table, quickstart,
  keyboard shortcuts, ASCII architecture diagram, roadmap checkboxes

### chore — GitHub remote (`chore`)

- Public repo `limjonathan/wiklite`, pushed main + tags

## 2026-08-22 (S10–S15 web UI slice)

### S14 — Graph view (`feat`)

- `GraphPage.tsx`: Sigma.js v3 WebGL renderer over graphology; forceatlas2
  layout (200 iters, barnesHut >500 nodes), folder-hue node coloring,
  click-node→navigate; graceful empty-graph handling

### S12 — Command palette + search (`feat`)

- `CommandPalette.tsx`: Ctrl/Cmd+K overlay — fuzzy file jump (client-side
  subsequence scorer), commands (new note / graph / theme), create-note-from-query
- `lib/fuzzy.ts`: position-weighted scorer + filter with unit tests

### S13 — Backlinks rail (`feat`)

- `BacklinksRail.tsx`: incoming links w/ source+snippet, outgoing links
  (unresolved styled red, click→create-or-open)

### S11 — CM6 editor (`feat`)

- `setup-editor.ts`: markdown GFM, wikilink decorations via StateField
  (resolved=accent underline / unresolved=dashed danger), click-to-open via
  domEventHandlers, `[[` autocomplete sourced from known-index StateEffect,
  Mod-s save + 800ms autosave, line wrapping, history
- `wikilink-ranges.ts`: pure link scanner + case-insensitive resolver
  (exact path → basename), fully unit-tested

### S10/S15 — Shell + note ops (`feat`)

- Vite 7 + React 19 scaffold: hash router (#/note/<id>, #/graph), dark/light
  theme w/ persistence, sidebar tree w/ client-side filter, topbar status dot
  (WS live/offline) + save-state indicator
- `api/client.ts`: typed fetch wrapper (ApiError w/ status), WS connect with
  exponential-backoff reconnect
- `state/vault.tsx`: VaultProvider — summaries seeded from tree (fix: were only
  fed by deltas), delta application, current-note lifecycle, createAndOpen syncs hash
- NotePage drives openNote on route change; editor remounts per note

### Bugfixes found via live browser verification (Playwright MCP)

1. **Stale bundle cache** — fastify-static served index.html with default
   caching; browser kept running old JS. Fix: `Cache-Control: no-cache` for HTML.
2. **Summaries never initialized from tree** — resolver started empty so every
   wikilink resolved as unresolved → clicking created duplicates.
3. **createAndOpen didn't update the hash** — route stayed on old note and
   NotePage immediately navigated back.

### Verification

- `pnpm lint` ✓ · `pnpm typecheck` ✓ · `pnpm test` ✓ **124/124**
- Live browser E2E by hand: open→edit autosave path wired, link navigation,
  create-on-click (file created server-side, tree updated live), palette jump,
  graph render. Screenshots captured.

## 2026-08-22 (S7/S8/S9)

### S9 — CLI + runtime (`feat`)

- `cli.ts`: `wiklite serve <vault> [--port]` — argv validation via parseVaultConfig,
  binds 127.0.0.1 only (Tailscale-only exposure policy applies for remote use),
  SIGINT/SIGTERM graceful shutdown; `bootstrap()` exported for embedding/tests
- bin wiring: `wiklite` → dist/cli.js

### S8 — HTTP API (`feat`)

- `http-server.ts`: Fastify 5 REST surface — health/stats/tree, note
  GET/POST/PUT/DELETE (`?id=` query form), search/suggest, backlinks, graph,
  WS `/ws` (hello on connect, index-delta broadcast)
- zod request validation (query+body); typed error mapping: NotePathError→400,
  NotFound→404, Conflict→409, internal→500 without detail leakage
- @fastify/static serves web/dist when present (SPA ready for Phase 3)
- VaultService auto-publishes deltas to subscribers (API writes included)

### S7 — Watcher + fs adapter (`feat`)

- `node-vault-fs.ts`: Node adapter for the core `VaultFs` port + write/delete ops;
  containment guard rejects traversal before any fs call; manual pruned walk
  honors ignore patterns (never descends into .git etc.)
- `watcher.ts`: chokidar v4 watcher — function-based ignore matching,
  awaitWriteFinish(100ms), last-event-wins coalescing map flushed every 150ms;
  **exposes `ready` promise** so consumers never race initial scan
  (root-caused: pre-ready writes were swallowed as suppressed-initial adds)
- `vault-service.ts`: orchestrates notes/LinkIndex/SearchService; initialize,
  applyUpsert/applyRemoval (delta events carry removedLinkIds for client cache
  purge), save/create/delete with conflict semantics, tree/graph/search/stats

### Deps

- server += fastify@5, @fastify/websocket@11, @fastify/static@8, chokidar@4, zod
- root devDeps += tsx; typecheck/test scripts build core dist first (workspace
  types resolve through package exports)

### Verification

- `pnpm lint` ✓ · `pnpm typecheck` (core+server) ✓ · `pnpm test` ✓ **113/113**
- Live smoke: `wiklite serve` fixture vault — create/edit/delete while running;
  stats/graph/backlinks/search all reflected within ~250ms of fs change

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

## 2026-10-20 — Removed obsolete graphify workflow

- Removed references to the purged graphify tooling; repomix and normal code navigation remain.
