import { useState } from 'react';
import { validateBoardName, type BoardMeta } from '../storage';

interface BoardTabsProps {
  boards: BoardMeta[];
  activeId: string | null;
  /** True while a board is being opened; tabs ignore clicks until it's done. */
  isBusy: boolean;
  onSelect(id: string): void;
  /** Resolves to an error message to show, or null when the board was created. */
  onCreate(name: string): Promise<string | null>;
}

export function BoardTabs({ boards, activeId, isBusy, onSelect, onCreate }: BoardTabsProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (draft === null) return;
    const check = validateBoardName(
      draft,
      boards.map((b) => b.name),
    );
    if ('error' in check) {
      setError(check.error);
      return;
    }
    const failure = await onCreate(check.name);
    if (failure) {
      setError(failure);
      return;
    }
    setDraft(null);
    setError(null);
  }

  function cancel() {
    setDraft(null);
    setError(null);
  }

  return (
    <nav className="board-tabs" role="tablist" aria-label="Boards">
      {boards.map((b) => (
        <button
          key={b.id}
          type="button"
          role="tab"
          aria-selected={b.id === activeId}
          className={b.id === activeId ? 'board-tab board-tab--active' : 'board-tab'}
          title={b.name}
          disabled={isBusy && b.id !== activeId}
          onClick={() => {
            if (b.id !== activeId) onSelect(b.id);
          }}
        >
          {b.name}
        </button>
      ))}
      {draft === null ? (
        <button
          type="button"
          className="board-tab board-tab--add"
          title="New board"
          aria-label="New board"
          disabled={isBusy}
          onClick={() => setDraft('')}
        >
          +
        </button>
      ) : (
        <span className="board-tab-new">
          <input
            className={error ? 'board-tab-input board-tab-input--invalid' : 'board-tab-input'}
            autoFocus
            placeholder="Board name"
            aria-label="New board name"
            aria-invalid={error !== null}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void submit();
              if (e.key === 'Escape') cancel();
            }}
            // Leaving an untouched field closes it; leaving one with text keeps it so a
            // stray click doesn't throw away a name the user typed.
            onBlur={() => {
              if (draft.trim() === '') cancel();
            }}
          />
          {error ? (
            <span className="board-tab-error" role="alert">
              {error}
            </span>
          ) : null}
        </span>
      )}
    </nav>
  );
}
