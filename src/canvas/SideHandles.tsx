import { Handle, Position } from '@xyflow/react';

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
