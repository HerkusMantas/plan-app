import { describe, expect, it } from 'vitest';
import type { Node } from '@xyflow/react';
import { listGroupTabs } from '../src/ui/groupTabList';

const group = (id: string, x: number, y: number, label?: string): Node => ({
  id,
  type: 'group',
  position: { x, y },
  data: label === undefined ? {} : { label },
});
const card: Node = { id: 'c', type: 'text', position: { x: 0, y: 0 }, data: { text: 'not a group' } };

describe('listGroupTabs', () => {
  it('lists only groups, left to right', () => {
    const tabs = listGroupTabs([group('b', 500, 0, 'Nebaigta'), card, group('a', 0, 0, 'Padaryta')]);
    expect(tabs).toEqual([
      { id: 'a', label: 'Padaryta' },
      { id: 'b', label: 'Nebaigta' },
    ]);
  });

  it('orders groups in the same column top to bottom', () => {
    const tabs = listGroupTabs([group('low', 0, 800, 'Low'), group('high', 0, 0, 'High')]);
    expect(tabs.map((t) => t.id)).toEqual(['high', 'low']);
  });

  it('names a group without a label so its tab is not blank', () => {
    expect(listGroupTabs([group('a', 0, 0), group('b', 10, 0, '   ')])).toEqual([
      { id: 'a', label: 'Untitled group' },
      { id: 'b', label: 'Untitled group' },
    ]);
  });

  it('returns nothing for a board without groups', () => {
    expect(listGroupTabs([card])).toEqual([]);
  });
});
