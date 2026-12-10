import type { Edge, Node } from '@xyflow/react';

export type Side = 'top' | 'right' | 'bottom' | 'left';

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Default size for nodes React Flow hasn't measured yet; matches format/jsonCanvas.ts. */
const FALLBACK = { width: 250, height: 60 };
/** Space left between a card and the edge of a group that grew to fit it. */
const GROUP_PADDING = 20;
/** Space between a card and a child card created from one of its sides. */
const CHILD_GAP = { x: 80, y: 60 };
/** Space between sibling cards stacked on the same side. */
const SIBLING_GAP = { x: 40, y: 20 };

function rectOf(n: Node): Rect {
  return {
    x: n.position.x,
    y: n.position.y,
    width: n.width ?? n.measured?.width ?? FALLBACK.width,
    height: n.height ?? n.measured?.height ?? FALLBACK.height,
  };
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function isCentreInside(c: Rect, g: Rect): boolean {
  const cx = c.x + c.width / 2;
  const cy = c.y + c.height / 2;
  return cx > g.x && cx < g.x + g.width && cy > g.y && cy < g.y + g.height;
}

/** Returns `group` grown to fully cover every rect in `cards`, or `group` itself. */
function growGroup(group: Node, cards: readonly Rect[]): Node {
  const g = rectOf(group);
  let left = g.x;
  let top = g.y;
  let right = g.x + g.width;
  let bottom = g.y + g.height;
  for (const c of cards) {
    if (c.x < left) left = c.x - GROUP_PADDING;
    if (c.y < top) top = c.y - GROUP_PADDING;
    if (c.x + c.width > right) right = c.x + c.width + GROUP_PADDING;
    if (c.y + c.height > bottom) bottom = c.y + c.height + GROUP_PADDING;
  }
  if (left === g.x && top === g.y && right === g.x + g.width && bottom === g.y + g.height) return group;
  return { ...group, position: { x: left, y: top }, width: right - left, height: bottom - top };
}

/**
 * Grows each group so it fully covers the cards whose centre is inside it. A card counts
 * by its centre, not by touching the group, so the user can still drag a card out: once
 * the centre crosses the edge the group stops following it. Groups never shrink here, so
 * a size the user chose by hand is kept. Returns `nodes` itself when nothing changed.
 */
export function growGroupsToFit(nodes: Node[]): Node[] {
  const cards = nodes.filter((n) => n.type !== 'group' && !n.hidden).map(rectOf);
  let changed = false;
  const result = nodes.map((n) => {
    if (n.type !== 'group') return n;
    const g = rectOf(n);
    const grown = growGroup(n, cards.filter((c) => isCentreInside(c, g)));
    if (grown !== n) changed = true;
    return grown;
  });
  return changed ? result : nodes;
}

/**
 * Grows every group that holds `memberId` to also cover `cardId`. Used for a card
 * created from another card's "+": it belongs with that card even when it was placed
 * past the group's edge. Returns `nodes` itself when nothing changed.
 */
export function growGroupsAround(nodes: Node[], memberId: string, cardId: string): Node[] {
  const member = nodes.find((n) => n.id === memberId);
  const card = nodes.find((n) => n.id === cardId);
  if (!member || !card) return nodes;
  const m = rectOf(member);
  const c = rectOf(card);
  let changed = false;
  const result = nodes.map((n) => {
    if (n.type !== 'group' || !isCentreInside(m, rectOf(n))) return n;
    const grown = growGroup(n, [c]);
    if (grown !== n) changed = true;
    return grown;
  });
  return changed ? result : nodes;
}

export interface Tree {
  /** Cards hidden because a card above them, following arrows, is collapsed. */
  hiddenIds: Set<string>;
  /** For each collapsed card, how many cards it hides. */
  hiddenBelow: Record<string, number>;
  /** For each card with outgoing arrows, how many cards they point to. */
  childCount: Record<string, number>;
}

/** Follows arrows from source to target to work out what collapsed cards hide. */
export function computeTree(nodes: readonly Node[], edges: readonly Edge[]): Tree {
  const children = new Map<string, string[]>();
  for (const e of edges) {
    const list = children.get(e.source);
    if (list) list.push(e.target);
    else children.set(e.source, [e.target]);
  }

  const childCount: Record<string, number> = {};
  for (const [id, list] of children) childCount[id] = new Set(list).size;

  const hiddenIds = new Set<string>();
  const hiddenBelow: Record<string, number> = {};
  for (const n of nodes) {
    if (n.data.collapsed !== true) continue;
    // Seeded with the card itself so an arrow looping back doesn't hide the card the
    // user clicked to collapse.
    const seen = new Set<string>([n.id]);
    const queue = [...(children.get(n.id) ?? [])];
    while (queue.length > 0) {
      const id = queue.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      hiddenIds.add(id);
      queue.push(...(children.get(id) ?? []));
    }
    hiddenBelow[n.id] = seen.size - 1;
  }
  return { hiddenIds, hiddenBelow, childCount };
}

/**
 * Where a new child card goes when the user clicks the "+" on `side` of `source`: next to
 * it with the same size, then further along that side past any cards already there, so
 * repeated clicks stack siblings the way a tree is drawn.
 */
export function placeChildCard(source: Node, side: Side, nodes: readonly Node[]): Rect {
  const s = rectOf(source);
  const taken = nodes.filter((n) => n.type !== 'group' && !n.hidden).map(rectOf);
  const spot: Rect = { ...s };
  if (side === 'right') spot.x = s.x + s.width + CHILD_GAP.x;
  if (side === 'left') spot.x = s.x - s.width - CHILD_GAP.x;
  if (side === 'bottom') spot.y = s.y + s.height + CHILD_GAP.y;
  if (side === 'top') spot.y = s.y - s.height - CHILD_GAP.y;

  const isHorizontal = side === 'left' || side === 'right';
  // Each step jumps past the card in the way, so this ends after at most one step per card.
  for (let blocker = taken.find((t) => overlaps(spot, t)); blocker; blocker = taken.find((t) => overlaps(spot, t))) {
    if (isHorizontal) spot.y = blocker.y + blocker.height + SIBLING_GAP.y;
    else spot.x = blocker.x + blocker.width + SIBLING_GAP.x;
  }
  return spot;
}
