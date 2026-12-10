---

title: Welcome to wiklite
tags: [wiklite, guide]
---

# Welcome to wiklite

A local-first markdown wiki. Your notes are plain `.md` files in a folder you
own; wiklite indexes them and serves a web UI on `127.0.0.1` with backlinks,
search and a graph view.

This note is both documentation **and** a live demo — everything it describes is
exercised on this page. Switch between `source` and `preview` (top right) to see
the same content rendered two ways.

## Start here

1. Press `Ctrl+K` (or `Cmd+K`) and type anything — full-text search across every note.
2. Click any wikilink to open the note it points at.
3. Look at the **backlinks** panel on the right — it lists every note that links here.

## Writing

- Edit directly in the `source` view: CodeMirror 6 with markdown highlighting.
- **Autosave** fires 800 ms after you stop typing. `Ctrl+S` saves immediately.
- The top bar shows live save state: `saved`, `unsaved`, `saving…`, or `save failed`.
- Type `[[` to get **autocomplete** over every note in the vault.
- Switch to `preview` to see rendered markdown. Switching flushes a save first, so
  nothing in the editor can be lost across the toggle.

Supported in preview: headings, **bold**, _italic_, `inline code`, lists
(ordered and unordered), task lists, tables, blockquotes, fenced code with
language hinting, horizontal rules, images and links.

> Blockquotes look like this. Useful for pulling out a quote or a caveat.

| Markdown     | Renders as |
| ------------ | ---------- |
| `**bold**`   | **bold**   |
| `*italic*`   | _italic_   |
| `` `code` `` | `code`     |
| `~~strike~~` | ~~strike~~ |

```ts
// fenced code is syntax-highlighted and never linkified
const target = "[[not-a-link-inside-code]]"
```

## Linking

Wikilinks are Obsidian-compatible:

| Syntax                    | Meaning                                                        |
| ------------------------- | -------------------------------------------------------------- |
| `[[Note]]`                | link to a note                                                 |
| `[[Note\|display text]]`  | link with an alias                                             |
| `[[Note#Heading]]`        | link to a note, naming a heading                               |
| `[[Note#Heading\|alias]]` | both                                                           |
| `[text](other.md)`        | plain markdown link to a `.md` file                            |
| `![[file.png]]`           | embed — parsed and indexed, **not** rendered (see Limitations) |

**How a target resolves** (first match wins):

1. exact note path, `.md` implied — `[[ideas/Graph]]` → `ideas/Graph.md`
2. case-insensitive full path — `[[IDEAS/GRAPH]]` matches
3. unique filename, ignoring folders — `[[Graph]]` → `ideas/Graph.md`
4. otherwise **unresolved**

Resolved links are drawn in the accent colour with a solid underline.
Unresolved ones are **dashed and red** — click one and wiklite creates that note
and opens it. Try it: [[a note that does not exist yet]]

## Finding things

`Ctrl+K` opens the command palette. It searches **titles, headings, tags and
full body text**, so a word buried in a paragraph still finds its note. Results
marked `· content` matched in the body rather than the title.

The palette also runs commands: `New note…`, `Open graph view`, `Toggle theme`.
Type a query that matches nothing and it offers to create a note with that name.
`Esc` closes the palette from anywhere.

The sidebar has its own filter box that narrows the tree by path as you type.

Tags come from frontmatter (`tags: [wiklite, guide]`) and from inline tags written
in prose — this very sentence adds #demo. Both are searchable, so `q=demo` finds
this note.

## Backlinks

The right-hand panel has two sections:

- **backlinks** — every note linking _to_ the current note, with the line of
  context that contains the link. Click one to jump to the source.
- **outgoing** — every link _from_ the current note. Unresolved targets are
  marked, and clicking one creates the note.

The top bar shows a live count of unresolved links across the whole vault, so
dangling references don't silently rot.

Everything updates over a WebSocket: edit a file in another editor, or `git
pull` in a terminal, and the tree, panels and search index refresh within
roughly 250 ms. No reload needed.

## Graph view

`graph view` in the top bar renders the vault as a WebGL graph (Sigma.js):

- one node per note, coloured by its folder so clusters are visible
- one edge per resolved link (duplicates and self-links collapse)
- a force-directed layout; larger vaults switch to a Barnes–Hut approximation
- click a node to open that note

Unresolved targets are deliberately **not** drawn — the graph shows what exists.

## Files, folders and git

- A vault is just a folder. Any existing markdown collection works.
- These are skipped automatically: `.git/`, `.obsidian/`, `.trash/`,
  `.wiklite/`, `node_modules/`. Add your own patterns via the `ignore` config.
- **wiklite never commits, branches or pushes.** Sync is your own `git`
  workflow — the app only reads files. That means no merge conflicts invented by
  the app, and no lock-in if you stop using it.
- Indices are rebuilt from disk on start; there is no database and no sidecar
  state file to corrupt or migrate.

## Keyboard reference

| Keys                 | Action                                |
| -------------------- | ------------------------------------- |
| `Ctrl/Cmd+K`         | open the command palette              |
| `Esc`                | close the palette                     |
| `Ctrl/Cmd+S`         | save now                              |
| `[[` + typing        | autocomplete note names               |
| click a wikilink     | open note, or create it if unresolved |
| `source` / `preview` | toggle rendered markdown              |

## Running it

```bash
# serve any folder of markdown
npx wiklite serve ~/MyVault --port 8080

# or from a checkout
pnpm install && pnpm build
node packages/server/dist/cli.js serve ~/MyVault
```

The HTTP API is available if you want to script against the vault:

| Endpoint                 | Purpose                     |
| ------------------------ | --------------------------- |
| `GET /api/tree`          | folder tree of notes        |
| `GET /api/note?id=`      | note body, links, backlinks |
| `PUT /api/note?id=`      | save content                |
| `POST /api/note`         | create a note               |
| `DELETE /api/note?id=`   | delete a note               |
| `GET /api/search?q=`     | full-text search            |
| `GET /api/graph`         | nodes and edges             |
| `GET /api/backlinks?id=` | backlinks only              |
| `WS /ws`                 | live index deltas           |

## Limitations

Honest list, so nothing surprises you:

- **Embeds are parsed but not rendered.** `![[image.png]]` is indexed and shows
  as a link, but images and transclusions are not displayed. There is no asset
  endpoint yet.
- **No mobile layout.** The three-pane UI assumes a wide viewport.
- **Single user, localhost only.** There is no authentication; the server binds
  `127.0.0.1`. Reach it remotely over a private network (e.g. Tailscale), not by
  exposing the port.
- **No rename-with-link-rewrite.** Moving a file leaves old links unresolved
  (they are highlighted red rather than breaking silently).
- **Heading anchors are not scrolled to.** `[[Note#Heading]]` opens the note, but
  jumps nowhere, and a heading-only link like `[[#Heading]]` is plain text.
- **No block references, plugins or themes beyond dark/light.** Notes are
  files, not blocks.
- **Typo tolerance scales with word length** — short words need to be closer to
  correct than long ones. Prefixes always match.

## Try it

1. Click [[a note that does not exist yet]] — watch it get created and appear in
   the tree without a reload.
2. Press `Ctrl+K`, type `honest`, and notice this note matches on body text.
3. Open `graph view` and click any node.
4. Edit this note, wait a second, and watch the save indicator.
5. Add `#tag` anywhere and search for it.
