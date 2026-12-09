# Contributing to Plan APP

This guide is for developers who want to build Plan APP from source or add a feature. For end-user docs, see [README.md](README.md).

> **Status: pre-alpha.** The repository doesn't have the initial scaffold yet. The commands and APIs below are the target design: they'll work once the first scaffold commit lands. Until then, open an issue before you start on anything bigger than a typo.

## What it is and why it's built this way

Plan APP is an infinite-canvas planner (cards, tasks, arrows, groups), similar to Miro or Obsidian Canvas. It runs as a desktop app now and is planned as a web app later. The architecture follows from three goals:

1. **One codebase for desktop and web.** The UI is a React + TypeScript app. [Tauri 2](https://tauri.app) wraps it for desktop. The future web build reuses the same `src/` with a different storage backend.
2. **Smooth on large boards.** The canvas uses [React Flow](https://reactflow.dev) (`@xyflow/react`), which only renders the nodes in view. State lives in [Zustand](https://zustand.docs.pmnd.rs) stores, so a change to one card doesn't re-render the whole board.
3. **New features without touching the core.** Each feature (sticky notes, tasks, images, drawing…) is a self-contained module that registers its node types and commands. To add a feature, you add one folder and one line in the registry.

Data is stored as [JSON Canvas](https://jsoncanvas.org) files (`.canvas`), an open format that Obsidian can also read.

## Prerequisites

To develop on Windows (the primary target):

- **Node.js 20 LTS or later**, which includes npm
- **Rust (stable)**, installed with [rustup](https://rustup.rs)
- **Microsoft C++ Build Tools**, with the "Desktop development with C++" workload
- **Microsoft Edge WebView2** (already installed on Windows 10/11)
- **Git**

On macOS and Linux, follow the [Tauri prerequisites guide](https://tauri.app/start/prerequisites/) for your OS. These platforms aren't release targets yet, but they should build.

Check your setup:

```bash
node -v      # v20.x or newer
cargo -V     # any recent stable
```

## Quickstart

Clone, install and run the desktop app in dev mode with hot reload:

```bash
git clone https://github.com/YOUR-USERNAME/plan-app.git
cd plan-app
npm install
npm run tauri dev
```

Other scripts:

```bash
npm run dev          # frontend only, in the browser at http://localhost:1420 (in-memory storage)
npm run test         # unit tests (Vitest)
npm run lint         # ESLint + TypeScript type check
npm run tauri build  # Windows installer → src-tauri/target/release/bundle/nsis/
```

### Adding a feature

Below is a complete feature that adds a "sticky note" card type with a keyboard shortcut. Create `src/features/sticky-note/index.tsx`:

```tsx
import type { Node, NodeProps } from '@xyflow/react';
import type { Feature } from '../types';

type StickyNoteNode = Node<{ text: string; color: string }, 'sticky-note'>;

function StickyNote({ data, selected }: NodeProps<StickyNoteNode>) {
  return (
    <div
      className="sticky-note"
      style={{ background: data.color, outline: selected ? '2px solid #3b82f6' : 'none' }}
    >
      {data.text}
    </div>
  );
}

export const stickyNote: Feature = {
  id: 'sticky-note',
  nodeTypes: { 'sticky-note': StickyNote },
  commands: [
    {
      id: 'sticky-note.create',
      label: 'New sticky note',
      shortcut: 'N',
      run: (ctx) =>
        ctx.addNode({
          type: 'sticky-note',
          position: ctx.cursorPosition(),
          width: 200,
          height: 200,
          data: { text: '', color: '#fde68a' },
        }),
    },
  ],
};
```

Then register it in `src/features/registry.ts`:

```ts
import { stickyNote } from './sticky-note';
// ...
export const features: Feature[] = [cards, links, groups, stickyNote];
```

Run `npm run tauri dev`, press `N` on the canvas, and the note appears. It shows up in the command palette (`Ctrl+K`) too and is saved to the `.canvas` file automatically.

## Configuration

These three options are the ones you'll change most often:

### 1. `src/features/registry.ts`: which features load

The `features` array decides which node types, commands and toolbar buttons exist. Remove an entry to disable a feature, or put experimental features behind a check:

```ts
export const features: Feature[] = [
  cards, links, groups, tasks,
  ...(import.meta.env.DEV ? [drawing] : []), // dev builds only
];
```

### 2. `src/storage/index.ts`: where boards are saved

Everything that reads or writes boards goes through the `StorageAdapter` interface. Nothing else in the code touches the disk directly.

```ts
export interface StorageAdapter {
  listBoards(): Promise<BoardMeta[]>;
  loadBoard(id: string): Promise<JsonCanvas>;
  saveBoard(id: string, board: JsonCanvas): Promise<void>;
  deleteBoard(id: string): Promise<void>;
}
```

| Adapter | Used by | Backend |
|---|---|---|
| `TauriFsAdapter` | desktop (`npm run tauri dev/build`) | `.canvas` files in the workspace folder, via Tauri's fs plugin |
| `MemoryAdapter` | `npm run dev`, tests | in-memory, lost on reload |
| *(planned)* `HttpAdapter` | web app | REST API + sync |

The adapter is picked once at startup. To add the web backend later, implement this interface and you won't need to change anything else.

### 3. `src-tauri/tauri.conf.json`: desktop app identity and packaging

| Key | Purpose |
|---|---|
| `identifier` | `com.planapp.desktop`. It sets the settings and data folder location, so **don't change it after the first release**, or users lose their settings. |
| `app.windows[0]` | Default window size, minimum size, title. |
| `bundle.targets` | Installer formats. `["nsis"]` for Windows now; add `"dmg"`, `"appimage"`, `"deb"` when other platforms ship. |

## Project structure

```
plan-app/
├── src/                        # Frontend, shared by desktop and the future web app
│   ├── main.tsx                # Entry point: picks a storage adapter, mounts <App/>
│   ├── App.tsx
│   ├── canvas/                 # Canvas shell: React Flow setup, viewport, selection, shortcuts
│   ├── features/               # One folder per feature (cards, links, groups, tasks, ...)
│   │   ├── types.ts            # Feature, Command, FeatureContext interfaces
│   │   └── registry.ts         # List of enabled features
│   ├── store/                  # Zustand stores: board state, undo/redo history, UI state
│   ├── storage/                # StorageAdapter interface + implementations
│   ├── format/                 # JSON Canvas read/write and validation
│   └── ui/                     # Shared components: toolbar, command palette, settings
├── src-tauri/                  # Rust desktop shell
│   ├── src/main.rs             # Window setup, plugin registration
│   ├── capabilities/           # Tauri permissions (which folders the app may access)
│   └── tauri.conf.json
├── tests/                      # Vitest unit tests + Playwright end-to-end tests
├── docs/                       # Maintainer docs, design decisions
├── package.json
└── vite.config.ts
```

Rules of thumb:
- Code in `features/` imports from `canvas/`, `store/` and `ui/`, never from another feature.
- Only `storage/` knows about Tauri file APIs. Keep `src/` free of other `@tauri-apps/*` imports so the web build stays possible.

## Pull requests

1. Fork and create a branch: `feature/<short-name>` or `fix/<short-name>`.
2. Keep each PR to one feature or fix.
3. `npm run lint` and `npm run test` must pass.
4. If you change user-visible behavior, update README.md.

## Documentation

Full documentation: [docs](https://github.com/YOUR-USERNAME/plan-app/wiki) <!-- TODO: replace with the real docs URL -->

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
