import { useLayoutEffect, useRef, useState } from 'react';
import { Handle, NodeResizer, Position, type Node, type NodeProps } from '@xyflow/react';
import { useBoardStore } from '../../store/boardStore';
import type { Feature } from '../types';

type TextNode = Node<{ text?: string; color?: string }, 'text'>;

// Handle ids are the JSON Canvas side names, so an arrow's attachment point survives a
// round trip through the file (see format/jsonCanvas.ts).
const SIDES = [
  ['top', Position.Top],
  ['right', Position.Right],
  ['bottom', Position.Bottom],
  ['left', Position.Left],
] as const;

export function SideHandles() {
  // Every handle is a source. The canvas uses ConnectionMode.Loose, which lets a source
  // connect to another source, so users can drag an arrow from any side in any direction
  // without the extra overlapping target handles that strict mode would need.
  return SIDES.map(([id, position]) => <Handle key={id} id={id} type="source" position={position} />);
}

/**
 * True when the element's content is taller than the element. Re-measured on resize
 * because the user can resize a card without the text changing.
 */
function useIsOverflowing(text: string | undefined) {
  const ref = useRef<HTMLDivElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setIsOverflowing(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);
  return [ref, isOverflowing] as const;
}

function TextCard({ id, data, selected }: NodeProps<TextNode>) {
  const [isEditing, setIsEditing] = useState(false);
  const [textRef, isOverflowing] = useIsOverflowing(data.text);
  const updateCard = useBoardStore((s) => s.updateCard);
  const checkpoint = useBoardStore((s) => s.checkpoint);

  return (
    <div className="card" style={data.color ? { borderColor: data.color } : undefined} onDoubleClick={() => setIsEditing(true)}>
      <NodeResizer isVisible={selected} minWidth={80} minHeight={40} onResizeStart={checkpoint} />
      <SideHandles />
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
