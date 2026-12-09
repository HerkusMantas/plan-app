import { useCallback, useEffect, useRef, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { Canvas } from './canvas/Canvas';
import { fromJsonCanvas, toJsonCanvas } from './format/jsonCanvas';
import type { Settings } from './settings/settings';
import { onAppClose, type StorageAdapter } from './storage';
import { useBoardStore } from './store/boardStore';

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

  useEffect(() => {
    (async () => {
      try {
        const boards = await storage.listBoards();
        const id = boards[0]?.id ?? DEFAULT_BOARD;
        const { nodes, edges } = fromJsonCanvas(await storage.getBoard(id));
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
        <strong>{boardId ?? 'Loading…'}</strong>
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
      {boardId ? (
        // Keyed by board so the viewport and Canvas state start fresh for each board.
        <ReactFlowProvider key={boardId}>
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
