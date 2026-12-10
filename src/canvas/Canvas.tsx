import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MiniMap,
  ReactFlow,
  SelectionMode,
  useReactFlow,
} from '@xyflow/react';
import { commands, edgeTypes, nodeTypes } from '../features/registry';
import { ArrowMarkerDefs } from '../features/arrows';
import type { FeatureContext } from '../features/types';
import { useBoardStore } from '../store/boardStore';
import { matchShortcut } from './shortcuts';

// The background dot spacing and the snap step must be equal, or snapped cards visibly
// sit between dots.
const GRID = 20;

interface CanvasProps {
  snapToGrid: boolean;
}

export function Canvas({ snapToGrid }: CanvasProps) {
  const nodes = useBoardStore((s) => s.nodes);
  // Read once at mount (App re-mounts Canvas per board). React Flow's `fitView` on a board
  // that opens empty waits for the first card to appear and then zooms to fit that one
  // card, which jumps the view to maximum zoom right as the user starts working.
  const [hasCardsOnOpen] = useState(() => useBoardStore.getState().nodes.length > 0);
  const edges = useBoardStore((s) => s.edges);
  const onNodesChange = useBoardStore((s) => s.onNodesChange);
  const onEdgesChange = useBoardStore((s) => s.onEdgesChange);
  const onConnect = useBoardStore((s) => s.onConnect);
  const checkpoint = useBoardStore((s) => s.checkpoint);
  const fitGroups = useBoardStore((s) => s.fitGroups);
  const { screenToFlowPosition } = useReactFlow();

  const wrapperRef = useRef<HTMLDivElement>(null);
  // A ref, not state: the pointer moves on every frame and nothing renders from it.
  const lastPointer = useRef<{ x: number; y: number } | null>(null);
  const [isAltHeld, setIsAltHeld] = useState(false);

  const ctx = useMemo<FeatureContext>(
    () => ({
      addCard(node) {
        const id = node.id ?? crypto.randomUUID();
        useBoardStore.getState().addCard({ ...node, id });
        return id;
      },
      cursorPosition() {
        let point = lastPointer.current;
        if (!point) {
          const rect = wrapperRef.current?.getBoundingClientRect();
          point = rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : { x: 0, y: 0 };
        }
        return screenToFlowPosition(point);
      },
    }),
    [screenToFlowPosition],
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Alt') setIsAltHeld(true);

      // Single-letter shortcuts would otherwise fire while the user types in a card.
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;

      const { undo, redo } = useBoardStore.getState();
      if (matchShortcut(e, 'Ctrl+Z')) {
        e.preventDefault();
        undo();
        return;
      }
      // Both: Ctrl+Y is the Windows convention, Ctrl+Shift+Z the macOS/Linux one.
      if (matchShortcut(e, 'Ctrl+Y') || matchShortcut(e, 'Ctrl+Shift+Z')) {
        e.preventDefault();
        redo();
        return;
      }

      const command = commands.find((c) => c.shortcut && matchShortcut(e, c.shortcut));
      if (command) {
        e.preventDefault();
        command.run(ctx);
      }
    }
    function onKeyUp(e: KeyboardEvent) {
      if (e.key === 'Alt') setIsAltHeld(false);
    }
    // If Alt is released while the window is in the background, keyup never arrives
    // and snapping would stay off until the next Alt press.
    function onBlur() {
      setIsAltHeld(false);
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [ctx]);

  const onDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      // React Flow has no pane double-click callback. Checking the target class keeps a
      // double-click on a card (which opens its editor) from also creating a new card.
      if (!(e.target as HTMLElement).classList.contains('react-flow__pane')) return;
      lastPointer.current = { x: e.clientX, y: e.clientY };
      commands.find((c) => c.id === 'cards.create')?.run(ctx);
    },
    [ctx],
  );

  return (
    <div
      ref={wrapperRef}
      className="canvas"
      onPointerMove={(e) => (lastPointer.current = { x: e.clientX, y: e.clientY })}
      onPointerLeave={() => (lastPointer.current = null)}
      onDoubleClick={onDoubleClick}
    >
      <ArrowMarkerDefs />
      {nodes.length === 0 ? (
        <div className="empty-hint">
          Double-click anywhere to add a card.
          <br />
          Press C for a card, T for a todo list, G for a group. Click a + on a card's edge to add a linked card, or drag it to draw an arrow.
        </div>
      ) : null}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        // One undo step per drag or resize, taken before the first movement. The store
        // can't do this itself because it only sees per-frame position changes.
        onNodeDragStart={checkpoint}
        onSelectionDragStart={checkpoint}
        // Groups grow once the card is dropped, not on every frame of the drag.
        onNodeDragStop={fitGroups}
        onSelectionDragStop={fitGroups}
        connectionMode={ConnectionMode.Loose}
        // Off so that a click on a card's "+" adds a child card (see SideHandles).
        // Arrows are still drawn by dragging from the "+".
        connectOnClick={false}
        snapToGrid={snapToGrid && !isAltHeld}
        snapGrid={[GRID, GRID]}
        // Double-click is "new card" (see onDoubleClick); zooming on it as well would
        // move the board under the card that was just placed.
        zoomOnDoubleClick={false}
        // Miro-style navigation: wheel pans, Ctrl+wheel zooms, left-drag on empty space
        // draws a selection box, middle mouse or Space+drag pans.
        panOnScroll
        selectionOnDrag
        selectionMode={SelectionMode.Partial}
        panOnDrag={[1]}
        // Large boards: only nodes in the viewport are rendered. It costs a little while
        // panning on small boards, and it's what keeps a 2,000-card board at 60 fps.
        onlyRenderVisibleElements
        minZoom={0.05}
        maxZoom={4}
        deleteKeyCode={['Delete', 'Backspace']}
        fitView={hasCardsOnOpen}
        // A board with one or two cards would otherwise open zoomed in to 400%.
        fitViewOptions={{ maxZoom: 1 }}
        // Off because groups sit at zIndex -1 under cards. React Flow raises a selected
        // node by 1000, which would put a selected group, and its tinted background,
        // on top of every card inside it.
        elevateNodesOnSelect={false}
        // Allowed by React Flow's MIT license. The maintainers ask projects that hide it
        // to consider sponsoring them: https://reactflow.dev/pro
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={GRID} />
        <MiniMap pannable zoomable />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
