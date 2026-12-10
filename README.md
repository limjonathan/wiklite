<div align="center">

# wiklite

**A local-first markdown wiki. Obsidian-lite, FOSS.**

Plain folders of `.md` files · backlinks · instant fuzzy search · graph view
· served from `localhost` — your notes stay yours.

[![ci](https://github.com/limjonathan/wiklite/actions/workflows/ci.yml/badge.svg)](https://github.com/limjonathan/wiklite/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](./LICENSE)
[![node](https://img.shields.io/badge/node-%E2%89%A522-green.svg)](./package.json)

![wiklite editor with backlinks rail](docs/screenshots/editor.png)

</div>

## Why

Obsidian's core is closed source. Logseq wants bullets. Foam needs VS Code.
SiYuan keeps a database. **wiklite** is the missing lightweight core:

- a plain folder of markdown files is the entire source of truth,
- sync is whatever `git` workflow you already use — the app never touches your repo,
- the UI is served locally in your browser, no Electron, no account, no cloud.

## Features

|                         |                                                                                   |
| ----------------------- | --------------------------------------------------------------------------------- |
| 🔗 **Backlinks**        | every incoming link with context snippet, live-updating                           |
| 🔍 **Full-text search** | `Ctrl+K` palette — titles, headings, **tags** and body, fuzzy + typo-tolerant     |
| 👁 **Rendered preview**  | GFM markdown in a sanitized (DOMPurify) view; wikilinks stay clickable            |
| 🕸️ **Graph view**       | WebGL (Sigma.js) — smooth at thousands of notes                                   |
| ✍️ **Real editing**     | CodeMirror 6, `[[` autocomplete, autosave, unresolved-link styling                |
| 📁 **Plain folders**    | Obsidian-compatible wikilinks (`[[note]]`, `[[note\|alias]]`, `[[note#heading]]`) |
| 🌿 **Passive git**      | your repo, your rules — wiklite only reads status                                 |

![rendered preview with clickable wikilinks](docs/screenshots/preview.png)

## Quickstart

```bash
npx wiklite serve ~/MyVault          # → http://127.0.0.1:8080
```

or from source:

```bash
git clone https://github.com/limjonathan/wiklite && cd wiklite
pnpm install && pnpm build
node packages/server/dist/cli.js serve ~/MyVault --port 8080
```

> Any folder of `.md` files works as a vault. Existing Obsidian vaults are
> read happily — `.obsidian/` is ignored automatically.

New here? Drop [`docs/seed-note.md`](docs/seed-note.md) into your vault. It
documents every feature and demonstrates each one live as you read it.

## Keyboard shortcuts

| Keys               | Action                                                     |
| ------------------ | ---------------------------------------------------------- |
| `Ctrl/Cmd + K`     | command palette — content search, fuzzy jump, create       |
| `Esc`              | close the palette                                          |
| `Ctrl/Cmd + S`     | save now (autosave runs after 800 ms idle)                 |
| `source`/`preview` | toggle rendered markdown; switching to preview saves first |
| click a wikilink   | open note — creates it first if it doesn't exist yet       |

## Architecture

```
┌────────────┐   REST + WebSocket   ┌─────────────────┐
│  browser   │ ◄──────────────────► │  local server   │
│  React 19  │    index deltas      │  Fastify 5      │
│  CM6+Sigma │                      │  chokidar       │
└────────────┘                      └────────┬────────┘
                                             │ watches
                                      ┌──────▼──────┐
                                      │  your vault │  plain .md + git
                                      └─────────────┘
```

| Package                              | Role                                                           |
| ------------------------------------ | -------------------------------------------------------------- |
| [`packages/core`](packages/core)     | pure domain logic — parser, link index, fuzzy search. Zero IO. |
| [`packages/server`](packages/server) | Fastify API, file watcher, static serving, `wiklite` CLI       |
| [`packages/web`](packages/web)       | React SPA — editor, palette, panels, graph                     |

## Development

```bash
pnpm install
pnpm lint && pnpm typecheck && pnpm test   # what CI runs
pnpm --filter @wiklite/web dev             # HMR against a running server
```

See [AGENTS.md](AGENTS.md) for architecture conventions and the step roadmap.

## Roadmap

- [x] core engine — parsing, link index, search
- [x] local server — watcher, REST + WS, CLI
- [x] web UI — editor, backlinks, palette, graph
- [ ] Playwright E2E suite
- [ ] security hardening pass
- [ ] v0.1.0 packaging & release

## Contributing

Issues and PRs welcome — conventional commits (`feat:`, `fix:`, …) keep the
log readable. Run the gates before pushing; CI enforces them anyway.

## License

[AGPL-3.0-or-later](./LICENSE) — like the best of the linked-notes world.
