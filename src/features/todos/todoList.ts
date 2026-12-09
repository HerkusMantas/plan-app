export interface TodoItem {
  id: string;
  text: string;
  isDone: boolean;
}

/**
 * Items from a card's saved data. Files can be edited by hand or by other tools, so an
 * entry without an id or text is skipped instead of breaking the whole card.
 */
export function readItems(value: unknown): TodoItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v: unknown) => {
    if (typeof v !== 'object' || v === null) return [];
    const { id, text, isDone } = v as Record<string, unknown>;
    if (typeof id !== 'string' || typeof text !== 'string') return [];
    return [{ id, text, isDone: isDone === true }];
  });
}

/** Inserts `item` right after `afterId`, or at the end when that id isn't given or found. */
export function addItem(items: readonly TodoItem[], item: TodoItem, afterId?: string): TodoItem[] {
  const index = afterId === undefined ? -1 : items.findIndex((i) => i.id === afterId);
  if (index === -1) return [...items, item];
  return [...items.slice(0, index + 1), item, ...items.slice(index + 1)];
}

export function toggleItem(items: readonly TodoItem[], id: string): TodoItem[] {
  return items.map((i) => (i.id === id ? { ...i, isDone: !i.isDone } : i));
}

export function updateItemText(items: readonly TodoItem[], id: string, text: string): TodoItem[] {
  return items.map((i) => (i.id === id ? { ...i, text } : i));
}

export function removeItem(items: readonly TodoItem[], id: string): TodoItem[] {
  return items.filter((i) => i.id !== id);
}

export function countDone(items: readonly TodoItem[]): number {
  return items.filter((i) => i.isDone).length;
}

/**
 * The card's text as a Markdown task list. It goes into the JSON Canvas `text` field, so
 * Obsidian, which doesn't know todo cards, still shows the list with its checkboxes.
 */
export function toMarkdown(title: string, items: readonly TodoItem[]): string {
  // A line break inside an item would end the list item early in Markdown.
  const lines = items.map((i) => `- [${i.isDone ? 'x' : ' '}] ${i.text.replace(/\s*\n\s*/g, ' ')}`);
  const heading = title.trim() ? `## ${title.trim()}` : '';
  if (!heading) return lines.join('\n');
  if (lines.length === 0) return heading;
  return `${heading}\n\n${lines.join('\n')}`;
}
