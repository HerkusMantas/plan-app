import { describe, expect, it } from 'vitest';
import type { Edge, Node } from '@xyflow/react';
import { fromJsonCanvas, parseJsonCanvas, toJsonCanvas } from '../src/format/jsonCanvas';

describe('JSON Canvas mapping', () => {
  it('round-trips text, group and edge with sides', () => {
    const nodes: Node[] = [
      { id: 'a', type: 'text', position: { x: 10.6, y: 20.2 }, width: 200, height: 100, data: { text: 'Hello' } },
      { id: 'g', type: 'group', position: { x: 0, y: 0 }, width: 500, height: 400, data: { label: 'Week 1' } },
    ];
    const edges: Edge[] = [{ id: 'e', source: 'a', target: 'g', sourceHandle: 'right', targetHandle: 'left', label: 'next' }];

    const doc = toJsonCanvas(nodes, edges);
    expect(doc.nodes?.[0]).toMatchObject({ type: 'text', x: 11, y: 20, text: 'Hello' });
    expect(doc.edges?.[0]).toMatchObject({ fromNode: 'a', toNode: 'g', fromSide: 'right', toSide: 'left', label: 'next' });

    const back = fromJsonCanvas(doc);
    expect(back.nodes.find((n) => n.id === 'g')).toMatchObject({ type: 'group', zIndex: -1, data: { label: 'Week 1' } });
    expect(back.edges[0]).toMatchObject({ source: 'a', target: 'g', sourceHandle: 'right', targetHandle: 'left' });
  });

  it('stores custom node types as text with a planapp extension and restores them', () => {
    const nodes: Node[] = [
      { id: 's', type: 'sticky-note', position: { x: 0, y: 0 }, width: 200, height: 200, data: { text: 'Buy milk', color: '#fde68a' } },
    ];
    const doc = toJsonCanvas(nodes, []);
    expect(doc.nodes?.[0]).toMatchObject({ type: 'text', text: 'Buy milk', planapp: { type: 'sticky-note' } });
    expect(fromJsonCanvas(doc).nodes[0]).toMatchObject({ type: 'sticky-note', data: { text: 'Buy milk', color: '#fde68a' } });
  });

  it('keeps a collapsed card collapsed through a save and load', () => {
    const nodes: Node[] = [
      { id: 'a', type: 'text', position: { x: 0, y: 0 }, width: 200, height: 60, data: { text: 'Lenta', collapsed: true } },
      { id: 'b', type: 'text', position: { x: 0, y: 0 }, width: 200, height: 60, data: { text: 'Open' } },
      { id: 't', type: 'todo', position: { x: 0, y: 0 }, width: 200, height: 60, data: { text: '', items: [], collapsed: true } },
    ];
    const doc = toJsonCanvas(nodes, []);
    expect(doc.nodes?.[0]).toMatchObject({ type: 'text', collapsed: true });
    // Absent rather than false, so files without collapsed cards look exactly as before.
    expect(doc.nodes?.[1]).not.toHaveProperty('collapsed');
    const back = fromJsonCanvas(doc).nodes;
    expect(back[0]?.data).toMatchObject({ collapsed: true });
    expect(back[1]?.data).not.toHaveProperty('collapsed');
    expect(back[2]).toMatchObject({ type: 'todo', data: { collapsed: true } });
  });

  it('ignores a collapsed field that is not exactly true', () => {
    // A hand-edited file, so it goes through the parser like a file read from disk.
    const doc = parseJsonCanvas('{"nodes":[{"id":"a","type":"text","x":0,"y":0,"width":10,"height":10,"collapsed":"yes"}]}');
    const { nodes } = fromJsonCanvas(doc);
    expect(nodes[0]?.data).not.toHaveProperty('collapsed');
  });

  it('drops edges that point to missing nodes', () => {
    const { edges } = fromJsonCanvas({
      nodes: [{ id: 'a', type: 'text', x: 0, y: 0, width: 10, height: 10 }],
      edges: [{ id: 'e', fromNode: 'a', toNode: 'gone' }],
    });
    expect(edges).toEqual([]);
  });

  it('treats an empty file as an empty board and rejects non-objects', () => {
    expect(parseJsonCanvas('')).toEqual({ nodes: [], edges: [] });
    expect(() => parseJsonCanvas('[]')).toThrow();
  });
});
