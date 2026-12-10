import type { Node } from '@xyflow/react';

export interface GroupTab {
  id: string;
  label: string;
}

/**
 * One tab per group on the board, left to right and then top to bottom, so tabs come
 * in the order the groups are laid out.
 */
export function listGroupTabs(nodes: readonly Node[]): GroupTab[] {
  return nodes
    .filter((n) => n.type === 'group')
    .sort((a, b) => a.position.x - b.position.x || a.position.y - b.position.y)
    .map((n) => {
      const label = typeof n.data.label === 'string' ? n.data.label.trim() : '';
      return { id: n.id, label: label || 'Untitled group' };
    });
}
