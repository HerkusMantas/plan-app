import { useEffect, useState } from 'react';
import { NodeResizer, type Node, type NodeProps } from '@xyflow/react';
import { CollapseToggle } from '../../canvas/CollapseToggle';
import { SideHandles } from '../../canvas/SideHandles';
import { useBoardStore } from '../../store/boardStore';
import { useIsOverflowing } from '../../ui/useIsOverflowing';
import type { Feature } from '../types';

type TextNode = Node<{ text?: string; color?: string; collapsed?: boolean }, 'text'>;

function TextCard({ id, data, selected }: NodeProps<TextNode>) {
  // A card created with the "+" on another card's edge opens ready to type in.
  const [isEditing, setIsEditing] = useState(() => useBoardStore.getState().editingCardId === id);
  const [textRef, isOverflowing] = useIsOverflowing(data.text);
  const updateCard = useBoardStore((s) => s.updateCard);
  const checkpoint = useBoardStore((s) => s.checkpoint);
  const fitGroups = useBoardStore((s) => s.fitGroups);

  useEffect(() => {
    // Cleared once read, or the editor would reopen whenever the card scrolls back into
    // view: off-screen cards are unmounted and mounted again.
    const { editingCardId, clearEditingCard } = useBoardStore.getState();
    if (editingCardId === id) clearEditingCard();
  }, [id]);

  return (
    <div className="card" style={data.color ? { borderColor: data.color } : undefined} onDoubleClick={() => setIsEditing(true)}>
      <NodeResizer isVisible={selected} minWidth={80} minHeight={40} onResizeStart={checkpoint} onResizeEnd={fitGroups} />
      <SideHandles />
      <CollapseToggle id={id} isCollapsed={data.collapsed === true} />
      {isEditing ? (
        <textarea
          // `nodrag` stops React Flow from treating text selection as a card drag, and
          // `nowheel` lets the textarea scroll instead of zooming the canvas.
          className="card-editor nodrag nowheel"
          autoFocus
          value={data.text ?? ''}
          // One undo step per editing session, not one per keystroke.
          onFocus={checkpoint}
          onChange={(e) => updateCard(id, { text: e.target.value })}
          onBlur={() => setIsEditing(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') e.currentTarget.blur();
          }}
        />
      ) : (
        <div
          ref={textRef}
          // `nowheel` only when there is something to scroll. On every card it would stop
          // the wheel from panning the board whenever the mouse is over any card.
          className={isOverflowing ? 'card-text card-text--overflowing nowheel' : 'card-text'}
        >
          {data.text || <span className="placeholder">Double-click to edit</span>}
        </div>
      )}
    </div>
  );
}

export const cards: Feature = {
  id: 'cards',
  // `text` is the JSON Canvas type name; using it as the React Flow type means plain
  // text nodes need no conversion on load or save.
  nodeTypes: { text: TextCard },
  commands: [
    {
      id: 'cards.create',
      label: 'New card',
      shortcut: 'C',
      run: (ctx) =>
        ctx.addCard({
          type: 'text',
          position: ctx.cursorPosition(),
          width: 260,
          height: 120,
          data: { text: '' },
        }),
    },
  ],
};
