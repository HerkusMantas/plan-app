import {
  addEdge,
  type Connection,
  type Edge,
  type EdgeChangeset,
  type Node,
  type NodeChange,
  type NodeChangeset,
} from '@xyflow/react';
import { create } from 'zustand';
import { computeTree, growGroupsAround, growGroupsToFit, placeChildCard, type Side, type Tree } from './layout';

interface Snapshot {
  nodes: Node[];
  edges: Edge[];
}

// Each snapshot only holds references to immutable arrays, so it's cheap. The limit is
// there because a long session of edits on a big board would otherwise keep every old
// version of every changed node in memory.
const HISTORY_LIMIT = 100;

export interface BoardState {
  boardId: string | null;
  nodes: Node[];
  edges: Edge[];
  past: Snapshot[];
  future: Snapshot[];
  /**
   * Goes up on every change that should be saved. Autosave watches this number instead
   * of `nodes`, because `nodes` also changes on selection and on React Flow's own size
   * measurements, and saving on those would rewrite the file just from clicking around.
   */
  revision: number;
  /** Derived from nodes and edges: what collapsed cards hide. Never edited directly. */
  tree: Tree;
  /** A card that should open its editor when it mounts, set for a card just created. */
  editingCardId: string | null;

  openBoard(id: string, nodes: Node[], edges: Edge[]): void;
  onNodesChange(changes: NodeChangeset): void;
  onEdgesChange(changes: EdgeChangeset): void;
  onConnect(connection: Connection): void;
  addCard(node: Node): void;
  updateCard(id: string, patch: Record<string, unknown>): void;
  toggleCollapsed(id: string): void;
  /** Adds a card next to `sourceId` on `side`, joined to it by an arrow. Returns its id. */
  addChildCard(sourceId: string, side: Side): string;
  /** Grows groups to cover their cards. Call when a drag or resize ends. */
  fitGroups(): void;
  clearEditingCard(): void;
  /** Records the current state as one undo step. Call before a user action starts. */
  checkpoint(): void;
  undo(): void;
  redo(): void;
}

function isUserNodeChange(c: NodeChange): boolean {
  switch (c.type) {
    case 'select':
      return false;
    case 'dimensions':
      // React Flow sends a dimensions change when it first measures a node after it
      // renders. Only changes made with the resize handles (`resizing` is set) are edits.
      return c.resizing !== undefined;
    default:
      return true;
  }
}

const OPPOSITE: Record<Side, Side> = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' };

/**
 * Recomputes what collapsed cards hide and sets `hidden` on the cards and arrows that
 * changed. `hidden` is derived and never saved. Arrows need it as well: React Flow 13
 * keeps drawing an arrow whose card is hidden.
 */
function withTree(nodes: Node[], edges: Edge[]): { nodes: Node[]; edges: Edge[]; tree: Tree } {
  const tree = computeTree(nodes, edges);
  const { hiddenIds } = tree;
  const nextNodes = nodes.map((n) => {
    const isHidden = hiddenIds.has(n.id);
    return Boolean(n.hidden) === isHidden ? n : { ...n, hidden: isHidden };
  });
  const nextEdges = edges.map((e) => {
    const isHidden = hiddenIds.has(e.source) || hiddenIds.has(e.target);
    return Boolean(e.hidden) === isHidden ? e : { ...e, hidden: isHidden };
  });
  return { nodes: nextNodes, edges: nextEdges, tree };
}

export const useBoardStore = create<BoardState>()((set, get) => ({
  boardId: null,
  nodes: [],
  edges: [],
  past: [],
  future: [],
  revision: 0,
  tree: computeTree([], []),
  editingCardId: null,

  openBoard(id, nodes, edges) {
    // Undo history belongs to one board. Keeping it across a board switch would let
    // Ctrl+Z put the previous board's cards onto this one.
    set({ boardId: id, ...withTree(nodes, edges), past: [], future: [], revision: 0, editingCardId: null });
  },

  onNodesChange(changes) {
    const edits = changes.toArray().filter(isUserNodeChange);
    // Deleting is a single discrete action, so it gets its own undo step here. Moves and
    // resizes are checkpointed once at drag/resize start (Canvas, NodeResizer) instead,
    // because they arrive as a change per mouse-move frame.
    const hasRemove = edits.some((c) => c.type === 'remove');
    if (hasRemove) get().checkpoint();
    set((s) => {
      const nodes = changes.applyTo(s.nodes);
      return {
        // Only a removal can change what is hidden. Skipping the rest keeps drags cheap,
        // since they arrive as one change per mouse-move frame.
        ...(hasRemove ? withTree(nodes, s.edges) : { nodes }),
        revision: edits.length > 0 ? s.revision + 1 : s.revision,
      };
    });
  },

  onEdgesChange(changes) {
    const edits = changes.toArray().filter((c) => c.type !== 'select');
    if (edits.some((c) => c.type === 'remove')) get().checkpoint();
    set((s) => {
      const edges = changes.applyTo(s.edges);
      return {
        edges,
        ...(edits.length > 0 ? withTree(s.nodes, edges) : {}),
        revision: edits.length > 0 ? s.revision + 1 : s.revision,
      };
    });
  },

  onConnect(connection) {
    // JSON Canvas has no "connect to self" concept and Obsidian draws it as a broken
    // line, so we don't allow creating one.
    if (connection.source === connection.target) return;
    get().checkpoint();
    set((s) => {
      const edges = addEdge({ ...connection, id: crypto.randomUUID() }, s.edges);
      return { ...withTree(s.nodes, edges), revision: s.revision + 1 };
    });
  },

  addCard(node) {
    get().checkpoint();
    set((s) => ({
      // Only the new node is selected so that follow-up keyboard actions (Delete,
      // typing) apply to it and not to whatever was selected before.
      nodes: growGroupsToFit([...s.nodes.map((n) => (n.selected ? { ...n, selected: false } : n)), { ...node, selected: true }]),
      revision: s.revision + 1,
    }));
  },

  updateCard(id, patch) {
    set((s) => ({
      nodes: s.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)),
      revision: s.revision + 1,
    }));
  },

  toggleCollapsed(id) {
    get().checkpoint();
    set((s) => {
      const nodes = s.nodes.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, collapsed: n.data.collapsed !== true } } : n,
      );
      const next = withTree(nodes, s.edges);
      // Cards shown again may now stick out of their group.
      return { ...next, nodes: growGroupsToFit(next.nodes), revision: s.revision + 1 };
    });
  },

  addChildCard(sourceId, side) {
    const { nodes, edges } = get();
    const source = nodes.find((n) => n.id === sourceId);
    if (!source) throw new Error(`No card with id ${sourceId}`);
    const spot = placeChildCard(source, side, nodes);
    const id = crypto.randomUUID();
    const child: Node = {
      id,
      type: 'text',
      position: { x: spot.x, y: spot.y },
      width: spot.width,
      height: spot.height,
      selected: true,
      data: { text: '' },
    };
    const arrow: Edge = { id: crypto.randomUUID(), source: sourceId, target: id, sourceHandle: side, targetHandle: OPPOSITE[side] };
    get().checkpoint();
    const nextEdges = [...edges, arrow];
    const next = withTree([...nodes.map((n) => (n.selected ? { ...n, selected: false } : n)), child], nextEdges);
    set((s) => ({
      ...next,
      // The child joins its parent's group first, then other groups catch up.
      nodes: growGroupsToFit(growGroupsAround(next.nodes, sourceId, id)),
      editingCardId: id,
      revision: s.revision + 1,
    }));
    return id;
  },

  fitGroups() {
    set((s) => {
      const nodes = growGroupsToFit(s.nodes);
      return nodes === s.nodes ? {} : { nodes, revision: s.revision + 1 };
    });
  },

  clearEditingCard() {
    set({ editingCardId: null });
  },

  checkpoint() {
    const { nodes, edges, past } = get();
    set({ past: [...past.slice(-(HISTORY_LIMIT - 1)), { nodes, edges }], future: [] });
  },

  undo() {
    const { past, future, nodes, edges, revision } = get();
    const prev = past.at(-1);
    if (!prev) return;
    set({
      ...withTree(prev.nodes, prev.edges),
      past: past.slice(0, -1),
      future: [{ nodes, edges }, ...future],
      revision: revision + 1,
    });
  },

  redo() {
    const { past, future, nodes, edges, revision } = get();
    const next = future[0];
    if (!next) return;
    set({
      ...withTree(next.nodes, next.edges),
      past: [...past, { nodes, edges }],
      future: future.slice(1),
      revision: revision + 1,
    });
  },
}));
