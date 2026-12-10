# wiklite — AGENTS.md

Local-first markdown wiki (Obsidian-lite, FOSS, AGPL-3.0). Plain folders of `.md`
files are the source of truth; a local server indexes them and serves a web UI
with backlinks, instant fuzzy search, and a graph view. Git sync is passive:
the app never touches git; users own their repo workflow.

## Layout

```
packages/
├── core/    # Pure TS domain logic. ZERO IO/Node/browser imports (lint-enforced goal).
│   └── src/
│       ├── types.ts        # Domain contracts: NoteRecord, RawLink, IndexDelta, ServerEvent…
│       ├── config.ts       # zod VaultConfig schema + parseVaultConfig
│       ├── path-utils.ts   # normalizeNotePath, splitNoteName, joinNotePath
│       └── errors.ts       # WikliteError hierarchy
├── server/  # Fastify REST + WS API, chokidar watcher, static serve (S8/S9)
└── web/     # React 19 + Vite SPA: CM6 editor, palette, backlinks rail, Sigma graph (S10+)
    └── src/
        ├── components/   # Shell, NotePage, EditorPane, PreviewPane, CommandPalette, GraphPage
        ├── lib/          # pure helpers: fuzzy, markdown (marked+DOMPurify), wikilink split/linkify
        ├── editor/       # CM6 extensions: wikilink decorations, `[[` autocomplete, known-index state
        └── state/        # VaultProvider (notes/live deltas/save), hash router
```

## Testing notes

- Default vitest environment is `node`. DOM-only tests opt in per file with
  `// @vitest-environment jsdom` (jsdom is a root devDependency).
- Pure logic (parsing, fuzzy scoring, wikilink splitting) must stay DOM-free so
  it runs in `node`; DOM code lives in `lib/preview-linkify.ts` and components.

## Commands

```bash
pnpm install          # setup (esbuild build pre-approved via pnpm-workspace.yaml)
pnpm test             # vitest run (all packages)
pnpm test:watch       # vitest watch mode
pnpm lint             # biome check .
pnpm lint:fix         # biome check --write .
pnpm typecheck        # tsc --noEmit over packages/core (extend as packages land)
pnpm build            # pnpm -r build
```

CI: `.github/workflows/ci.yml` runs lint → typecheck → test with coverage on node 22.

## Conventions

- **Immutability always** — new objects/arrays, never mutate; `readonly` on all domain types.
- **No code comments** unless explicitly requested.
- Files < 400 lines typical, hard cap 800. Extract utilities early.
- All external input validated with zod (`parseVaultConfig` pattern: safeParse → typed error).
- Custom error classes extend `WikliteError` (`errors.ts`); no bare `throw new Error` in library code.
- NodeNext ESM: relative imports MUST use `.js` extensions.
- No secrets, ever. Server binds localhost by default; remote exposure must follow the
  host Tailscale-only policy (see `~/system_documentation/network.md`).

## Invariants (checked every step)

1. Vault files are never reformatted except explicit user save/rename ops.
2. `packages/core` stays framework-free and IO-free.
3. All indexes are rebuildable from full rescan — no persisted index state.
4. `pnpm lint && pnpm typecheck && pnpm test` green before any commit; coverage ≥80% on core.

## Roadmap (blueprint steps)

- [x] S1 monorepo scaffold · S2 domain types + config schema
- [x] S3 note parsing + ignore rules · S4 wikilink parser
- [x] S5 link index · S6 search service
- [x] S7 watcher deltas · S8 Fastify API · S9 WS + CLI bin
- [x] S10 web shell · S11 CM6 editor · S12 palette+search · S13 backlinks rail · S14 graph view · S15 create-on-click
- [ ] S16 Playwright E2E suite · S17 security pass · S18 docs/packaging v0.1.0

## Session-start token-saving workflow

Before multi-file work, regenerate AI indexes if stale vs last commit:

```bash
npx repomix . --output repomix-output.xml
```

Both artifacts are gitignored. Query them instead of reading files one by one.
