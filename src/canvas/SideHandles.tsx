import { Handle, Position, useNodeId } from '@xyflow/react';
import { useBoardStore } from '../store/boardStore';

// Handle ids are the JSON Canvas side names, so an arrow's attachment point survives a
// round trip through the file (see format/jsonCanvas.ts).
const SIDES = [
  ['top', Position.Top],
  ['right', Position.Right],
  ['bottom', Position.Bottom],
  ['left', Position.Left],
] as const;

export function SideHandles() {
  const nodeId = useNodeId();
  const addChildCard = useBoardStore((s) => s.addChildCard);

  // Every handle is a source. The canvas uses ConnectionMode.Loose, which lets a source
  // connect to another source, so users can drag an arrow from any side in any direction
  // without the extra overlapping target handles that strict mode would need.
  //
  // A click without a drag adds a child card on that side. It only arrives as a click
  // because the canvas turns off React Flow's click-to-connect (`connectOnClick`).
  return SIDES.map(([id, position]) => (
    <Handle
      key={id}
      id={id}
      type="source"
      position={position}
      className="plus-handle"
      title="Click to add a card, drag to draw an arrow"
      onClick={(e) => {
        e.stopPropagation();
        if (nodeId) addChildCard(nodeId, id);
      }}
    />
  ));
}
