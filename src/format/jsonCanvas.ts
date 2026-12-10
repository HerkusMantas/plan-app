import type { Edge, Node } from '@xyflow/react';

/** JSON Canvas 1.0 document. Spec: https://jsoncanvas.org/spec/1.0/ */
export interface JsonCanvas {
  nodes?: JsonCanvasNode[];
  edges?: JsonCanvasEdge[];
}

export type Side = 'top' | 'right' | 'bottom' | 'left';

export interface JsonCanvasNode {
  id: string;
  type: 'text' | 'file' | 'link' | 'group';
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  text?: string;
  file?: string;
  url?: string;
  label?: string;
  /**
   * Plan APP extension: the cards this one points to are hidden. Kept as a plain field
   * because the spec allows extra fields, and Obsidian then still opens the board, only
   * with everything expanded.
   */
  collapsed?: boolean;
  /** Plan APP extension: original node type and data for types the spec doesn't have. */
  planapp?: { type: string; data: Record<string, unknown> };
  [extra: string]: unknown;
}

export interface JsonCanvasEdge {
  id: string;
  fromNode: string;
  toNode: string;
  fromSide?: Side;
  toSide?: Side;
  fromEnd?: 'none' | 'arrow';
  toEnd?: 'none' | 'arrow';
  color?: string;
  label?: string;
}

const SPEC_TYPES = new Set(['text', 'file', 'link', 'group']);
const SIDES = new Set<string>(['top', 'right', 'bottom', 'left']);

/** Default size for nodes React Flow hasn't measured yet. */
const FALLBACK_SIZE = { width: 250, height: 60 };

export function toJsonCanvas(nodes: Node[], edges: Edge[]): JsonCanvas {
  return {
    nodes: nodes.map((n) => {
      const data = (n.data ?? {}) as Record<string, unknown>;
      const base = {
        id: n.id,
        // The spec requires integers. React Flow produces fractional coordinates after
        // zooming, and Obsidian rejects files containing them.
        x: Math.round(n.position.x),
        y: Math.round(n.position.y),
        width: Math.round(n.width ?? n.measured?.width ?? FALLBACK_SIZE.width),
        height: Math.round(n.height ?? n.measured?.height ?? FALLBACK_SIZE.height),
        ...(typeof data.color === 'string' ? { color: data.color } : {}),
        // Left out unless true, so boards without collapsed cards are written as before.
        ...(data.collapsed === true ? { collapsed: true } : {}),
      };

      if (n.type === 'text' || n.type === undefined) {
        return { ...base, type: 'text' as const, text: String(data.text ?? '') };
      }
      if (n.type === 'group') {
        return { ...base, type: 'group' as const, ...(data.label ? { label: String(data.label) } : {}) };
      }
      if (n.type === 'file') return { ...base, type: 'file' as const, file: String(data.file ?? '') };
      if (n.type === 'link') return { ...base, type: 'link' as const, url: String(data.url ?? '') };

      // Feature-specific types (sticky notes, tasks, ...) are not in the spec. Saving them
      // as text nodes keeps the board readable in Obsidian, which drops unknown node types,
      // and the `planapp` field lets us restore the original type on load.
      return {
        ...base,
        type: 'text' as const,
        text: typeof data.text === 'string' ? data.text : '',
        planapp: { type: n.type, data },
      };
    }),
    edges: edges.map((e) => ({
      id: e.id,
      fromNode: e.source,
      toNode: e.target,
      // Handle ids double as JSON Canvas sides (see features/cards). Anything else, such
      // as a handle added by a future feature, has no spec equivalent and is dropped.
      ...(e.sourceHandle && SIDES.has(e.sourceHandle) ? { fromSide: e.sourceHandle as Side } : {}),
      ...(e.targetHandle && SIDES.has(e.targetHandle) ? { toSide: e.targetHandle as Side } : {}),
      ...(typeof e.label === 'string' && e.label ? { label: e.label } : {}),
    })),
  };
}

export function fromJsonCanvas(doc: JsonCanvas): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = (doc.nodes ?? [])
    // Files can be hand-edited or written by other tools; skip what we can't place
    // rather than failing to open the whole board.
    .filter((n) => n && typeof n.id === 'string' && Number.isFinite(n.x) && Number.isFinite(n.y))
    .map((n) => {
      const common = {
        id: n.id,
        position: { x: n.x, y: n.y },
        width: n.width,
        height: n.height,
      };
      if (n.planapp && typeof n.planapp.type === 'string') {
        return { ...common, type: n.planapp.type, data: { ...n.planapp.data, text: n.text ?? n.planapp.data.text } };
      }
      const type = SPEC_TYPES.has(n.type) ? n.type : 'text';
      const node: Node = {
        ...common,
        type,
        data: {
          text: n.text,
          file: n.file,
          url: n.url,
          label: n.label,
          color: n.color,
          ...(n.collapsed === true ? { collapsed: true } : {}),
        },
      };
      if (type === 'group') {
        // Groups must render under the cards that sit on them, otherwise they swallow
        // clicks meant for those cards. JSON Canvas expresses this by array order, which
        // React Flow doesn't respect for overlapping nodes, so we pin groups to zIndex -1.
        node.zIndex = -1;
      }
      return node;
    });

  const ids = new Set(nodes.map((n) => n.id));
  const edges: Edge[] = (doc.edges ?? [])
    // An edge pointing at a missing node crashes React Flow's renderer.
    .filter((e) => e && ids.has(e.fromNode) && ids.has(e.toNode))
    .map((e) => ({
      id: e.id,
      source: e.fromNode,
      target: e.toNode,
      sourceHandle: e.fromSide ?? null,
      targetHandle: e.toSide ?? null,
      ...(e.label ? { label: e.label } : {}),
    }));

  return { nodes, edges };
}

export function parseJsonCanvas(text: string): JsonCanvas {
  // An empty file is a valid empty board: Obsidian creates new canvases this way.
  if (text.trim() === '') return { nodes: [], edges: [] };
  const parsed: unknown = JSON.parse(text);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Not a JSON Canvas file: top level must be an object');
  }
  return parsed as JsonCanvas;
}
