import { useBoardStore } from '../store/boardStore';

/**
 * Collapses or expands the cards this card points to. Renders nothing for a card without
 * outgoing arrows, which has nothing to hide.
 */
export function CollapseToggle({ id, isCollapsed }: { id: string; isCollapsed: boolean }) {
  // Read from the derived tree, not computed here: each card would otherwise walk every
  // arrow on every store update, which on a large board runs once per drag frame.
  const childCount = useBoardStore((s) => s.tree.childCount[id] ?? 0);
  const hiddenCount = useBoardStore((s) => s.tree.hiddenBelow[id] ?? 0);
  const toggleCollapsed = useBoardStore((s) => s.toggleCollapsed);

  if (childCount === 0) return null;

  return (
    <button
      type="button"
      className={isCollapsed ? 'collapse-toggle collapse-toggle--collapsed nodrag' : 'collapse-toggle nodrag'}
      title={isCollapsed ? `Show ${hiddenCount} hidden cards` : 'Hide the cards this one points to'}
      aria-label={isCollapsed ? `Expand, ${hiddenCount} hidden cards` : 'Collapse'}
      aria-expanded={!isCollapsed}
      onClick={(e) => {
        e.stopPropagation();
        toggleCollapsed(id);
      }}
      // Double-click on a card opens its editor; on this button it should only toggle.
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {isCollapsed ? `▸ ${hiddenCount}` : '▾'}
    </button>
  );
}
