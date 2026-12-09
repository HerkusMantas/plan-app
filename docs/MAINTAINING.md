# Maintaining Plan APP

These are notes for the project owner: decisions already made, the roadmap and the release process. User docs are in [README.md](../README.md), contributor docs in [CONTRIBUTING.md](../CONTRIBUTING.md).

## Decisions

Record every decision that would be expensive to reverse here, with the reason.

| # | Decision | Why | Alternatives considered |
|---|---|---|---|
| 1 | **Tauri 2** as the desktop shell | Small installer (~10 MB versus ~100 MB for Electron), low memory use, and builds for Windows, macOS and Linux from one codebase. | Electron: simpler, all JS, but heavy. |
| 2 | **React + TypeScript + Vite** for the UI | Largest ecosystem. The same code runs in a browser, so the web app later is a new storage adapter, not a rewrite. | Svelte: smaller ecosystem for canvas libraries. |
| 3 | **React Flow (`@xyflow/react`)** for the canvas | MIT licensed, renders only visible nodes, custom nodes are plain React components, and edges, minimap, zoom and selection are built in. | tldraw: needs a paid license for production use. Excalidraw: great for drawing but awkward for structured cards. Custom canvas: too much work for v1. |
| 4 | **JSON Canvas (`.canvas`)** as the file format | Open spec, readable by Obsidian, plain text that works with git and file sync. Extra Plan APP data goes in custom fields, which the spec allows. | SQLite: faster queries, but opaque and harder to sync as files. |
| 5 | **Feature modules + registry** | Requirement: adding features should be easy. The core stays small and features don't depend on each other. | Monolithic components. |
| 6 | **StorageAdapter interface** | Local only for now; web sync is undecided. This keeps that decision open. | Calling the file system directly from components. |
| 7 | **MIT License** | Permissive, simple, and anyone can use and contribute. | GPL-3.0 if derivatives must stay open source. |

## Roadmap

### v0.1: usable local board (Windows)
- [ ] Scaffold: Tauri 2 + React + TS + Vite, lint, tests, CI
- [ ] Infinite canvas: pan, zoom, minimap, grid, snap
- [ ] Text cards (Markdown), create/edit/delete, resize
- [ ] Arrows between cards, with labels
- [ ] Groups (named areas)
- [ ] Multi-select, copy/paste, undo/redo
- [ ] Save and load `.canvas` files, autosave, workspace folder
- [ ] Board list / switcher
- [ ] Settings screen
- [ ] Windows installer (NSIS) on GitHub Releases

### v0.2: planning features
- [ ] Task cards: checkbox, due date, priority
- [ ] Image and file cards (drag and drop from Explorer)
- [ ] Link cards with preview
- [ ] Command palette (`Ctrl+K`)
- [ ] Search across boards
- [ ] Colors, themes (light/dark)

### v0.3: whiteboard features
- [ ] Freehand drawing and shapes
- [ ] Sticky notes
- [ ] Templates (kanban, timeline, mind map)
- [ ] Export to PNG / PDF

### v1.0: cross-platform
- [ ] macOS and Linux builds
- [ ] Auto-update
- [ ] Performance target: 2,000 cards at 60 fps

### Later / undecided
- [ ] Web app (`HttpAdapter`, accounts, sync)
- [ ] Real-time collaboration
- [ ] Mobile

## Release process

1. Update `version` in `package.json` and `src-tauri/tauri.conf.json` (keep them equal).
2. Update `CHANGELOG.md`.
3. Commit, then tag: `git tag v0.1.0 && git push --tags`.
4. CI (GitHub Actions, `tauri-apps/tauri-action`) builds the Windows installer and attaches it to a draft release.
5. Install the draft build on a clean Windows machine, check it, then publish the release.

## Do not change after v0.1 ships

- `identifier` in `tauri.conf.json` (`com.planapp.desktop`): changing it moves the settings folder.
- How existing `.canvas` fields are read: add new fields, never rename or remove old ones.
