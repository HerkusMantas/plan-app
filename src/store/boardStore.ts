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

  openBoard(id: string, nodes: Node[], edges: Edge[]): void;
  onNodesChange(changes: NodeChangeset): void;
  onEdgesChange(changes: EdgeChangeset): void;
  onConnect(connection: Connection): void;
  addCard(node: Node): void;
  updateCard(id: string, patch: Record<string, unknown>): void;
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

export const useBoardStore = create<BoardState>()((set, get) => ({
  boardId: null,
  nodes: [],
  edges: [],
  past: [],
  future: [],
  revision: 0,

  openBoard(id, nodes, edges) {
    // Undo history belongs to one board. Keeping it across a board switch would let
    // Ctrl+Z put the previous board's cards onto this one.
    set({ boardId: id, nodes, edges, past: [], future: [], revision: 0 });
  },

  onNodesChange(changes) {
    const edits = changes.toArray().filter(isUserNodeChange);
    // Deleting is a single discrete action, so it gets its own undo step here. Moves and
    // resizes are checkpointed once at drag/resize start (Canvas, NodeResizer) instead,
    // because they arrive as a change per mouse-move frame.
    if (edits.some((c) => c.type === 'remove')) get().checkpoint();
    set((s) => ({
      nodes: changes.applyTo(s.nodes),
      revision: edits.length > 0 ? s.revision + 1 : s.revision,
    }));
  },

  onEdgesChange(changes) {
    const edits = changes.toArray().filter((c) => c.type !== 'select');
    if (edits.some((c) => c.type === 'remove')) get().checkpoint();
    set((s) => ({
      edges: changes.applyTo(s.edges),
      revision: edits.length > 0 ? s.revision + 1 : s.revision,
    }));
  },

  onConnect(connection) {
    // JSON Canvas has no "connect to self" concept and Obsidian draws it as a broken
    // line, so we don't allow creating one.
    if (connection.source === connection.target) return;
    get().checkpoint();
    set((s) => ({
      edges: addEdge({ ...connection, id: crypto.randomUUID() }, s.edges),
      revision: s.revision + 1,
    }));
  },

  addCard(node) {
    get().checkpoint();
    set((s) => ({
      // Only the new node is selected so that follow-up keyboard actions (Delete,
      // typing) apply to it and not to whatever was selected before.
      nodes: [...s.nodes.map((n) => (n.selected ? { ...n, selected: false } : n)), { ...node, selected: true }],
      revision: s.revision + 1,
    }));
  },

  updateCard(id, patch) {
    set((s) => ({
      nodes: s.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)),
      revision: s.revision + 1,
    }));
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
      ...prev,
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
      ...next,
      past: [...past, { nodes, edges }],
      future: future.slice(1),
      revision: revision + 1,
    });
  },
}));
