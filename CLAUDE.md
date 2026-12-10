# Plan APP

Infinite-canvas planner (cards, arrows, groups), similar to Miro and Obsidian Canvas.
Desktop first (Windows, then Linux and macOS), web app later.

## Language

- Talk to the user in Lithuanian.
- Write code, comments, commit messages and docs in English.

## Stack

- Tauri 2 (Rust desktop shell), React 19, TypeScript (strict), Vite
- React Flow (`@xyflow/react`) for the canvas, Zustand for state
- Vitest for unit tests, ESLint for linting
- Boards are stored as JSON Canvas files (`.canvas`, https://jsoncanvas.org)

## Commands

- Lint and type check: `npm run lint`
- Unit tests: `npm run test`
- Production build: `npm run build`
- Desktop app: `npm run tauri dev`. Browser only: `npm run dev` (boards are kept in memory)

`dev` and `tauri dev` never exit. Never use them as the verification step. Start them
in the background only for screenshots or end-to-end checks, then stop them.

## Workflow

1. Before writing code, post a short plan and wait for the user to approve it.
2. If anything is unclear, ask. Don't guess. Ask in particular before changing:
   - how `.canvas` files are read or written (`src/format/`)
   - the `StorageAdapter` interface (`src/storage/types.ts`)
   - `identifier` in `src-tauri/tauri.conf.json`
3. Change only what was asked. If you notice something else, mention it; don't fix it.
4. If you had to assume anything, list it at the top of your summary.
5. After every task, update the board `Plan APP development.canvas` in the workspace
   folder (default `Documents\Plan APP`). Groups: "Padaryta" (done), "Nebaigta"
   (started or documented but not working), "Norime padaryti" (planned), "Užrašai"
   (known issues, decisions and why, open questions for the user, next version scope).
   Move finished items to "Padaryta", add new open items, write the content in Lithuanian.
   Keep the "Funkcionalumo medis" group in step: a tree of arrows from "Plan APP" to areas
   to features, with the card border color as status (`#22c55e` done, `#f59e0b`
   unfinished, `#6b7280` planned). Cards need at least 52 px height per text line. Items are
   `todo` cards: keep `planapp.data.items` and the Markdown `text` in sync (`toMarkdown`).
   Read the file first and never overwrite one that fails to parse. Afterwards tell the
   user to click another tab and back, because the app only reads a board when it opens it.
6. At the start of a session, read that board. If the user hasn't said what to do,
   propose the next task from "Nebaigta" or "Norime padaryti". Treat items the user
   checked or added under "Klausimai jums" as their decisions. Rule 1 still applies:
   post a plan and wait for approval before writing code.

## Done means green

After every meaningful change, run `npm run lint && npm run test`.
A task is done only when both pass with no errors.

- Write the failing test first, then the code.
- Never report success when a check fails. Report the failure and its output.
- If a test looks wrong, explain why before changing it.

## Dependencies

- Never install a package without the user's approval.
- When you propose one, state: weekly downloads (aim for 100k+), date of the last
  release (within six months), number of maintainers (more than one).
- No new package for something the platform or an existing dependency already does.
- Pin exact versions (no `^` or `~`) and commit `package-lock.json`.

## Types

These `tsconfig.json` options stay on: `strict`, `noUncheckedIndexedAccess`,
`exactOptionalPropertyTypes`, `noImplicitOverride`.

- No `any`. Use `unknown` and narrow it.
- Write code that passes these checks from the start.

## Naming

Use these words in the UI, in code and in docs.

| Concept | Use | Never |
|---|---|---|
| One canvas file | board | canvas (for the file), page, document |
| A box on the board | card | node (except in React Flow API calls), note, item |
| Line between two cards | arrow | link, edge (except in React Flow and JSON Canvas APIs), connection |
| Area that frames cards | group | frame, section, container |
| Folder that holds boards | workspace | vault, library |

- Functions: `createBoard`, `getBoard`, `listBoards`, `updateBoard`, `deleteBoard`.
  Not `load`, `save`, `fetch`, `remove`, `handle`.
- Booleans read as statements: `isEditing`, `hasArrows`, `canUndo`.
- React components: PascalCase. Everything else: camelCase.

## Code rules

- Before adding a function or component, search for an existing one.
- No quick hacks and no unfinished code (`TODO`). If something can't be finished now,
  tell the user instead of leaving a marker.
- Comments explain why, not what.

## Architecture

Read `CONTRIBUTING.md` (section "Project structure") for the folder map. The rules that
matter most:

- Each feature is one folder in `src/features/` and is registered in
  `src/features/registry.ts`. Features never import from each other.
- Only `src/storage/` and `src/settings/` may import `@tauri-apps/*`. ESLint enforces
  this. It keeps the future web build possible.
- All board reads and writes go through `StorageAdapter`.
- Groups are not React Flow parent nodes. A card is in a group only by sitting inside
  its rectangle, as in JSON Canvas.
- Card types that JSON Canvas doesn't define are saved as `text` cards with a `planapp`
  field, so Obsidian can still open the board.

## Errors

- No empty `catch` and no `catch` that only logs. Handle the error or let it propagate.
- Show the user what failed and what to do next. Never "Something went wrong".
- If a board file can't be read, never overwrite it.

## Performance

- Target: 60 fps panning and zooming with 2,000 cards on the board.
- Saving must never block the UI.
- Build `nodeTypes` and `edgeTypes` once at module level, never inside a component.

## UI checks

After any change to what's on screen, take a screenshot and look at it before saying
it's done. Check:

- an empty board
- a card with very long text
- a board with 500 cards
- light and dark theme

Look for cut-off text, overlapping elements, and missing empty or loading states.

## Updating this file

When you make a mistake or learn something about this repo that isn't written here,
propose one new line for the failure log below. Add it only after the user approves.
Keep this file under 500 lines.

## Failure log

- React Flow 13: `onNodesChange` receives a `NodeChangeset`; use `changes.applyTo()` and `changes.toArray()`, not `applyNodeChanges`.
