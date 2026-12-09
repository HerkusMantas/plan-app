import type { EdgeTypes, NodeTypes } from '@xyflow/react';
import { cards } from './cards';
import { groups } from './groups';
import { arrows } from './arrows';
import { todos } from './todos';
import type { Command, Feature } from './types';

export const features: Feature[] = [cards, arrows, groups, todos];

// Built once at module load. React Flow re-mounts every node when the nodeTypes object
// identity changes, which drops focus and text selection and costs a full re-render, so
// these must not be rebuilt inside a component.
export const nodeTypes: NodeTypes = Object.assign({}, ...features.map((f) => f.nodeTypes ?? {}));
export const edgeTypes: EdgeTypes = Object.assign({}, ...features.map((f) => f.edgeTypes ?? {}));
export const commands: Command[] = features.flatMap((f) => f.commands ?? []);

// Fail at startup, not at the first key press, if two features claim the same node type
// or shortcut: the later one would silently win and the earlier feature would just stop
// working.
function assertUnique(label: string, keys: string[]) {
  const seen = new Set<string>();
  for (const k of keys) {
    if (seen.has(k)) throw new Error(`Two features register the same ${label}: "${k}"`);
    seen.add(k);
  }
}
assertUnique('node type', features.flatMap((f) => Object.keys(f.nodeTypes ?? {})));
assertUnique('edge type', features.flatMap((f) => Object.keys(f.edgeTypes ?? {})));
assertUnique('command id', commands.map((c) => c.id));
assertUnique('shortcut', commands.flatMap((c) => (c.shortcut ? [c.shortcut.toLowerCase()] : [])));
