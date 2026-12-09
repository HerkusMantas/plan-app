import type { EdgeTypes, Node, NodeTypes, XYPosition } from '@xyflow/react';

/** A card to add. `id` is generated when omitted. */
export type NewCard = Omit<Node, 'id'> & { id?: string };

/** What a feature's commands may do to the board. */
export interface FeatureContext {
  addCard(card: NewCard): string;
  /** Mouse position in canvas coordinates, or the viewport centre if the mouse is outside it. */
  cursorPosition(): XYPosition;
}

export interface Command {
  /** Namespaced as `<feature id>.<action>` so ids from different features can't clash. */
  id: string;
  label: string;
  /** For example `N`, `Ctrl+G`, `Ctrl+Shift+L`. */
  shortcut?: string;
  run(ctx: FeatureContext): void;
}

export interface Feature {
  id: string;
  nodeTypes?: NodeTypes;
  edgeTypes?: EdgeTypes;
  commands?: Command[];
}
