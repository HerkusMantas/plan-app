import { NodeResizer, type Node, type NodeProps } from '@xyflow/react';
import { useBoardStore } from '../../store/boardStore';
import type { Feature } from '../types';

type GroupNode = Node<{ label?: string; color?: string }, 'group'>;

// Groups are not React Flow parent nodes: cards keep absolute positions and are "in" a
// group only by sitting inside its rectangle, the same way JSON Canvas and Obsidian
// define it. React Flow parenting would store child positions relative to the group
// and require reordering the nodes array, both of which break the file format mapping.
function Group({ id, data, selected }: NodeProps<GroupNode>) {
  const updateCard = useBoardStore((s) => s.updateCard);
  const checkpoint = useBoardStore((s) => s.checkpoint);
  const fitGroups = useBoardStore((s) => s.fitGroups);

  return (
    <div className="group" style={data.color ? { borderColor: data.color } : undefined}>
      {/* After a resize the group grows back over cards it was dragged across. */}
      <NodeResizer isVisible={selected} minWidth={120} minHeight={80} onResizeStart={checkpoint} onResizeEnd={fitGroups} />
      <input
        className="group-label nodrag"
        value={data.label ?? ''}
        placeholder="Group"
        onFocus={checkpoint}
        onChange={(e) => updateCard(id, { label: e.target.value })}
      />
    </div>
  );
}

export const groups: Feature = {
  id: 'groups',
  nodeTypes: { group: Group },
  commands: [
    {
      id: 'groups.create',
      label: 'New group',
      shortcut: 'G',
      run: (ctx) =>
        ctx.addCard({
          type: 'group',
          position: ctx.cursorPosition(),
          width: 480,
          height: 320,
          // Rendered under cards; see the matching note in format/jsonCanvas.ts.
          zIndex: -1,
          data: { label: '' },
        }),
    },
  ],
};
