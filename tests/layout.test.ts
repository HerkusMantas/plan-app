import { describe, expect, it } from 'vitest';
import type { Edge, Node } from '@xyflow/react';
import { computeTree, growGroupsAround, growGroupsToFit, placeChildCard } from '../src/store/layout';

const card = (id: string, x: number, y: number, w = 100, h = 50, data: Record<string, unknown> = {}): Node => ({
  id,
  type: 'text',
  position: { x, y },
  width: w,
  height: h,
  data,
});
const group = (id: string, x: number, y: number, w: number, h: number): Node => ({
  id,
  type: 'group',
  position: { x, y },
  width: w,
  height: h,
  data: {},
});
const arrow = (source: string, target: string): Edge => ({ id: `${source}-${target}`, source, target });

describe('growGroupsToFit', () => {
  it('grows a group to cover a card whose centre is inside it', () => {
    const nodes = [group('g', 0, 0, 200, 200), card('a', 140, 140, 100, 100)];
    const out = growGroupsToFit(nodes);
    // 20 px of padding past the card's far edge.
    expect(out.find((n) => n.id === 'g')).toMatchObject({ position: { x: 0, y: 0 }, width: 260, height: 260 });
  });

  it('grows up and left too, keeping the far edges in place', () => {
    const nodes = [group('g', 100, 100, 200, 200), card('a', 60, 80, 100, 100)];
    const g = growGroupsToFit(nodes).find((n) => n.id === 'g');
    expect(g).toMatchObject({ position: { x: 40, y: 60 }, width: 260, height: 240 });
  });

  it('ignores a card whose centre is outside, so cards can be dragged out', () => {
    const nodes = [group('g', 0, 0, 200, 200), card('a', 180, 0, 100, 50)];
    expect(growGroupsToFit(nodes)).toBe(nodes);
  });

  it('never shrinks a group and returns the same array when nothing changed', () => {
    const nodes = [group('g', 0, 0, 500, 500), card('a', 10, 10)];
    expect(growGroupsToFit(nodes)).toBe(nodes);
  });

  it('ignores hidden cards', () => {
    const nodes = [group('g', 0, 0, 200, 200), { ...card('a', 150, 150, 100, 100), hidden: true }];
    expect(growGroupsToFit(nodes)).toBe(nodes);
  });
});

describe('computeTree', () => {
  const nodes = [
    card('root', 0, 0, 100, 50, { collapsed: true }),
    card('a', 0, 0),
    card('b', 0, 0),
    card('c', 0, 0),
    card('other', 0, 0),
  ];
  const edges = [arrow('root', 'a'), arrow('a', 'b'), arrow('b', 'c'), arrow('other', 'b')];

  it('hides everything reachable from a collapsed card', () => {
    const tree = computeTree(nodes, edges);
    expect([...tree.hiddenIds].sort()).toEqual(['a', 'b', 'c']);
    expect(tree.hiddenBelow).toEqual({ root: 3 });
  });

  it('counts direct children for every card with outgoing arrows', () => {
    expect(computeTree(nodes, edges).childCount).toEqual({ root: 1, a: 1, b: 1, other: 1 });
  });

  it('stops on arrows that loop back', () => {
    const loop = [arrow('root', 'a'), arrow('a', 'root')];
    expect([...computeTree(nodes, loop).hiddenIds]).toEqual(['a']);
  });

  it('hides nothing when no card is collapsed', () => {
    const open = nodes.map((n) => ({ ...n, data: {} }));
    expect(computeTree(open, edges).hiddenIds.size).toBe(0);
  });
});

describe('placeChildCard', () => {
  const source = card('s', 0, 0, 200, 100);

  it('puts the new card beside the source on the clicked side', () => {
    expect(placeChildCard(source, 'right', [source])).toEqual({ x: 280, y: 0, width: 200, height: 100 });
    expect(placeChildCard(source, 'left', [source])).toEqual({ x: -280, y: 0, width: 200, height: 100 });
    expect(placeChildCard(source, 'bottom', [source])).toEqual({ x: 0, y: 160, width: 200, height: 100 });
    expect(placeChildCard(source, 'top', [source])).toEqual({ x: 0, y: -160, width: 200, height: 100 });
  });

  it('moves down past cards already there, so siblings stack like a tree', () => {
    const taken = [source, card('a', 280, 0, 200, 100), card('b', 280, 120, 200, 100)];
    expect(placeChildCard(source, 'right', taken)).toMatchObject({ x: 280, y: 240 });
  });

  it('moves right past cards below the source', () => {
    const taken = [source, card('a', 0, 160, 200, 100)];
    expect(placeChildCard(source, 'bottom', taken)).toMatchObject({ x: 240, y: 160 });
  });

  it('does not treat groups or hidden cards as taken', () => {
    const nodes = [source, group('g', 0, 0, 1000, 1000), { ...card('h', 280, 0, 200, 100), hidden: true }];
    expect(placeChildCard(source, 'right', nodes)).toMatchObject({ x: 280, y: 0 });
  });
});

describe('growGroupsAround', () => {
  it('grows the groups holding the source card to take in a card placed outside them', () => {
    const nodes = [group('g', 0, 0, 420, 260), card('src', 30, 30, 220, 56), card('child', 330, 30, 220, 56), group('other', 2000, 0, 100, 100)];
    const out = growGroupsAround(nodes, 'src', 'child');
    expect(out.find((n) => n.id === 'g')).toMatchObject({ position: { x: 0, y: 0 }, width: 570, height: 260 });
    expect(out.find((n) => n.id === 'other')).toBe(nodes[3]);
  });

  it('changes nothing when the source card is not in a group', () => {
    const nodes = [group('g', 0, 0, 100, 100), card('src', 500, 500), card('child', 700, 500)];
    expect(growGroupsAround(nodes, 'src', 'child')).toBe(nodes);
  });
});
