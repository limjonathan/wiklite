# wiklite

Local-first markdown wiki. **Obsidian-lite, FOSS (AGPL-3.0).**

Plain folders of markdown files are the source of truth. A local server indexes
them and serves a fast web UI: backlinks, instant fuzzy search, graph view.
Your notes stay plain `.md` files you own; sync is whatever git workflow you
already use.

## Status

Early development — scaffold complete (S1/S2 of the blueprint plan). See
[AGENTS.md](./AGENTS.md) for architecture and roadmap.

## Planned

```bash
npx wiklite serve ~/MyVault        # → http://localhost:8080
```

- Obsidian-compatible wikilinks: `[[Note]]`, `[[Note|alias]]`, `[[Note#Heading]]`
- Backlinks panel with context snippets
- Instant client-side fuzzy search (MiniSearch)
- WebGL graph view (Sigma.js) that stays smooth at thousands of notes
- CodeMirror 6 editing with `[[` autocomplete and autosave
- Passive git awareness (dirty-file indicator only — never mutates your repo)

## Development

```bash
pnpm install
pnpm test && pnpm lint && pnpm typecheck
```

## License

[AGPL-3.0-or-later](./LICENSE)
