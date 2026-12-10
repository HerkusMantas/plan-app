import { useCallback, useEffect, useRef, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { Canvas } from './canvas/Canvas';
import { fromJsonCanvas, toJsonCanvas } from './format/jsonCanvas';
import type { Settings } from './settings/settings';
import { createBoard, onAppClose, type BoardMeta, type StorageAdapter } from './storage';
import { useBoardStore } from './store/boardStore';
import { BoardTabs } from './ui/BoardTabs';
import { GroupTabBar } from './ui/GroupTabBar';

const DEFAULT_BOARD = 'My board';

type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'error';

interface AppProps {
  storage: StorageAdapter;
  settings: Settings;
  settingsWarning: string | null;
}

export function App({ storage, settings, settingsWarning }: AppProps) {
  const boardId = useBoardStore((s) => s.boardId);
  const revision = useBoardStore((s) => s.revision);
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [loadError, setLoadError] = useState<string | null>(null);
  // The revision that's on disk. Compared with `revision` to know whether there is
  // anything to save, without keeping a copy of the board around.
  const savedRevision = useRef(0);
  const pendingWrite = useRef<Promise<boolean> | null>(null);
  const [boards, setBoards] = useState<BoardMeta[]>([]);
  const [isSwitching, setIsSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const listed = await storage.listBoards();
        // A new workspace has no files yet. The default board only gets a file on its
        // first save, so it's added to the tab list by hand.
        const initial = listed.length > 0 ? listed : [{ id: DEFAULT_BOARD, name: DEFAULT_BOARD }];
        const id = initial[0]?.id ?? DEFAULT_BOARD;
        const { nodes, edges } = fromJsonCanvas(await storage.getBoard(id));
        setBoards(initial);
        savedRevision.current = 0;
        useBoardStore.getState().openBoard(id, nodes, edges);
      } catch (err) {
        // Don't fall back to an empty board here: autosave would then overwrite the
        // file we failed to read, destroying the user's data.
        setLoadError(String(err));
      }
    })();
  }, [storage]);

  /** Writes unsaved changes to storage. Resolves to false if the write failed. */
  const flushChanges = useCallback(async (): Promise<boolean> => {
    // Writes are serialized. Two overlapping writes go through the same temp file, and
    // the slower, older one could rename last and win. Waiting first also means the
    // revision check below sees what the previous write actually stored.
    await pendingWrite.current;
    const { boardId: id, nodes, edges, revision: rev } = useBoardStore.getState();
    if (!id || rev === savedRevision.current) return true;
    setStatus('saving');
    const job = storage
      .updateBoard(id, toJsonCanvas(nodes, edges))
      .then(() => {
        savedRevision.current = rev;
        setStatus(useBoardStore.getState().revision === rev ? 'saved' : 'unsaved');
        return true;
      })
      .catch((err: unknown) => {
        console.error('Writing the board failed', { boardId: id, err });
        setStatus('error');
        return false;
      });
    pendingWrite.current = job;
    return job;
  }, [storage]);

  // Debounced autosave: waits for a pause in editing instead of writing on every
  // mouse-move of a drag.
  useEffect(() => {
    if (revision === savedRevision.current) return;
    setStatus('unsaved');
    if (settings.autosaveDelayMs <= 0) return;
    const timer = setTimeout(() => void flushChanges(), settings.autosaveDelayMs);
    return () => clearTimeout(timer);
  }, [revision, flushChanges, settings.autosaveDelayMs]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') {
        e.preventDefault();
        void flushChanges();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    // If the final write fails, the window stays open with the error showing, so the
    // user can retry with Ctrl+S instead of losing the edit.
    const removeCloseHandler = onAppClose(flushChanges);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      removeCloseHandler();
    };
  }, [flushChanges]);

  const switchBoard = useCallback(
    async (id: string) => {
      setIsSwitching(true);
      setSwitchError(null);
      try {
        // The current board must reach disk first. If that write fails, staying on it
        // keeps the unsaved edits on screen, and the save status tells the user to retry.
        if (!(await flushChanges())) return;
        const doc = await storage.getBoard(id);
        // Edits made while the file was loading would be lost by the switch below.
        if (!(await flushChanges())) return;
        const { nodes, edges } = fromJsonCanvas(doc);
        savedRevision.current = 0;
        useBoardStore.getState().openBoard(id, nodes, edges);
        setStatus('saved');
      } catch (err) {
        // The current board stays open, so nothing gets written over the file that
        // failed to load.
        setSwitchError(`Could not open the board "${id}": ${String(err)}. The file was not changed. Fix or move it, then click its tab again.`);
      } finally {
        setIsSwitching(false);
      }
    },
    [storage, flushChanges],
  );

  const addBoard = useCallback(
    async (name: string): Promise<string | null> => {
      try {
        const meta = await createBoard(
          storage,
          name,
          boards.map((b) => b.name),
        );
        setBoards((prev) => [...prev, meta].sort((a, b) => a.name.localeCompare(b.name)));
        await switchBoard(meta.id);
        return null;
      } catch (err) {
        return `Could not create the board: ${err instanceof Error ? err.message : String(err)}`;
      }
    },
    [storage, boards, switchBoard],
  );

  if (loadError) {
    return (
      <div className="fatal">
        <h1>Could not open the board</h1>
        <p>{loadError}</p>
        <p>The file was not changed. Fix or move it, then restart Plan APP.</p>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        {boardId ? (
          <BoardTabs
            boards={boards}
            activeId={boardId}
            isBusy={isSwitching}
            onSelect={(id) => void switchBoard(id)}
            onCreate={addBoard}
          />
        ) : (
          <strong>Loading…</strong>
        )}
        <span className={`save-status save-status--${status}`}>{STATUS_TEXT[status]}</span>
        <span className="workspace" title={settings.workspaceFolder}>
          {settings.workspaceFolder}
        </span>
      </header>
      {settingsWarning ? (
        <div className="banner banner--warning" role="alert">
          {settingsWarning}
        </div>
      ) : null}
      {switchError ? (
        <div className="banner banner--error" role="alert">
          {switchError}
        </div>
      ) : null}
      {boardId ? (
        // Keyed by board so the viewport and Canvas state start fresh for each board.
        <ReactFlowProvider key={boardId}>
          <GroupTabBar />
          <Canvas snapToGrid={settings.snapToGrid} />
        </ReactFlowProvider>
      ) : null}
    </div>
  );
}

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: 'Saved',
  unsaved: 'Unsaved changes',
  saving: 'Saving…',
  error: 'Could not write the board to disk. Your changes are still open. Press Ctrl+S to retry.',
};
