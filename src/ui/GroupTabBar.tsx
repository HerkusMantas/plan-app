import { useMemo } from 'react';
import { useReactFlow } from '@xyflow/react';
import { useBoardStore } from '../store/boardStore';
import { listGroupTabs, type GroupTab } from './groupTabList';

const FIT_OPTIONS = { padding: 0.08, duration: 300, maxZoom: 1 };

/** A second tab row with one tab per group. Clicking one moves the view to that group. */
export function GroupTabBar() {
  // Selected as a string so the row re-renders only when a group is added, removed,
  // renamed or reordered, not on every frame of a card drag.
  const key = useBoardStore((s) => JSON.stringify(listGroupTabs(s.nodes)));
  const tabs = useMemo(() => JSON.parse(key) as GroupTab[], [key]);
  const { fitView } = useReactFlow();

  if (tabs.length === 0) return null;

  return (
    <nav className="group-tabs" aria-label="Groups on this board">
      <button type="button" className="group-tab" onClick={() => void fitView(FIT_OPTIONS)}>
        Whole board
      </button>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          className="group-tab"
          title={t.label}
          onClick={() => void fitView({ ...FIT_OPTIONS, nodes: [{ id: t.id }] })}
        >
          {t.label}
        </button>
      ))}
    </nav>
  );
}
