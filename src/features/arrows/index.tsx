import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react';
import type { Feature } from '../types';

function ArrowEdge({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, label, selected }: EdgeProps) {
  const [path, labelX, labelY] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  return (
    <>
      <BaseEdge
        path={path}
        markerEnd={`url(#${ARROW_MARKER_ID})`}
        style={{ strokeWidth: selected ? 3 : 2 }}
        // A 2 px line is very hard to click; this widens the invisible hit area only.
        interactionWidth={20}
      />
      {label ? (
        <EdgeLabelRenderer>
          <div
            className="edge-label"
            // EdgeLabelRenderer renders into a separate HTML layer outside the SVG, so the
            // label has to be positioned manually at the midpoint getBezierPath returns.
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}

export const ARROW_MARKER_ID = 'planapp-arrow';

/** Shared <marker> for all arrows. Defining it once avoids one SVG marker per edge. */
export function ArrowMarkerDefs() {
  return (
    <svg style={{ position: 'absolute', width: 0, height: 0 }} aria-hidden>
      <defs>
        <marker id={ARROW_MARKER_ID} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
        </marker>
      </defs>
    </svg>
  );
}

export const arrows: Feature = {
  id: 'arrows',
  // Overriding `default` means every edge, including ones loaded from Obsidian files,
  // gets arrows and labels without the file having to name an edge type.
  edgeTypes: { default: ArrowEdge },
};

