# Plan APP

> **Status: pre-alpha.** No code has been written yet, so there are no downloads. This file describes what version 0.1 will do. Track progress in [docs/MAINTAINING.md](docs/MAINTAINING.md#roadmap).

Plan APP is a desktop planning tool built around an infinite canvas. You put cards, notes, tasks, images and links on a board, connect them with arrows and group them into areas. You can use it for project plans, trip itineraries, study notes or anything else you would otherwise sketch on a whiteboard. Boards are saved as plain `.canvas` files on your own disk, in the open [JSON Canvas](https://jsoncanvas.org) format, so you own your data and can open the same boards in Obsidian. Use it if you want a Miro-style board that works offline and doesn't need an account.

**Other docs:**
- Want to contribute code? See [CONTRIBUTING.md](CONTRIBUTING.md).
- Maintainer notes and roadmap: [docs/MAINTAINING.md](docs/MAINTAINING.md).

---

## Prerequisites

- **Windows 10 (version 1803 or later) or Windows 11**, 64-bit.
- **Microsoft Edge WebView2.** It comes with Windows 11. On Windows 10, the installer adds it if it is missing.
- About 100 MB of free disk space.

macOS and Linux builds are planned for later releases.

## Quickstart

1. Download `Plan-APP_x.y.z_x64-setup.exe` from the [Releases](https://github.com/HerkusMantas/plan-app/releases) page.
   Until the first release, use a development build instead: open [Actions](https://github.com/HerkusMantas/plan-app/actions/workflows/build-windows.yml), select the latest green run, and download the **Plan-APP-windows** artifact (you need to be signed in to GitHub).
2. Run the installer. The installer isn't code-signed yet, so Windows may show "Windows protected your PC". Click **More info**, then **Run anyway**. The installer adds a **Plan APP** shortcut to your desktop and Start menu.
3. On first launch, pick a **workspace folder**. All boards go there, for example `Documents\Plan APP`.
4. Click **New board** (`Ctrl+N`) and give it a name.
5. Build your board:

| Action | How |
|---|---|
| Add a card | Double-click empty space |
| Edit a card | Double-click the card |
| Connect two cards | Drag from the dot on a card's edge to another card |
| Pan | Hold `Space` and drag, or drag with the middle mouse button |
| Zoom | `Ctrl` + mouse wheel |
| Select several | Drag a box on empty space |
| Undo / redo | `Ctrl+Z` / `Ctrl+Y` |
| Command palette | `Ctrl+K` |

Changes save automatically. Your board is the file `<workspace>\<board name>.canvas`.

## Configuration

Open **Settings** with `Ctrl+,`. Settings are stored in `%APPDATA%\com.planapp.desktop\settings.json`.

| Setting | Default | What it does |
|---|---|---|
| `workspaceFolder` | chosen on first launch | Folder where boards (`.canvas` files) and attachments are stored. Point it at a synced folder (OneDrive, Dropbox, Syncthing) to back up boards or use them on another computer. |
| `autosaveDelayMs` | `1000` | How long to wait after your last change before saving to disk. Lower is safer, higher means fewer disk writes. Set it to `0` to save only on `Ctrl+S`. |
| `snapToGrid` | `true` | Aligns cards to a 20 px grid when you move or resize them. Hold `Alt` while dragging to turn snapping off for that one move. |

Example `settings.json`:

```json
{
  "workspaceFolder": "C:\\Users\\you\\Documents\\Plan APP",
  "autosaveDelayMs": 1000,
  "snapToGrid": true
}
```

## Project structure

What you'll find on disk:

```
Documents\Plan APP\            ← your workspace folder
├── Trip to Rome.canvas        ← one board (JSON Canvas file)
├── Q1 Goals.canvas
└── attachments\               ← images and files dropped onto boards

%APPDATA%\com.planapp.desktop\
├── settings.json              ← your settings
├── window-state.json          ← window size and position; delete it to reset
└── logs\                      ← attach these to bug reports
```

To see how the source code is organized, read [CONTRIBUTING.md](CONTRIBUTING.md#project-structure).

## Documentation and help

- Full documentation: [docs/](docs/)
- Bugs and feature requests: [Issues](https://github.com/HerkusMantas/plan-app/issues)

## License

[MIT](LICENSE)
