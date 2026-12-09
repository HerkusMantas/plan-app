import type { BoardMeta, StorageAdapter } from './types';

/** Characters Windows forbids in file names. Board ids become file names. */
export const FORBIDDEN_IN_FILE_NAMES = /[<>:"/\\|?*]/;

export type BoardNameCheck = { name: string } | { error: string };

/** Checks a board name the user typed. `existing` holds the names of the other boards. */
export function validateBoardName(input: string, existing: readonly string[]): BoardNameCheck {
  const name = input.trim();
  if (name === '') return { error: 'Type a name for the board.' };
  // Rejected rather than replaced: the file adapter would store "Q1: goals" as
  // "Q1_ goals.canvas", and the tab would change its name on the next start.
  if (FORBIDDEN_IN_FILE_NAMES.test(name)) {
    return { error: 'A board name cannot contain < > : " / \\ | ? or *.' };
  }
  // Compared without case because Windows and macOS file systems ignore it, so a second
  // board with the same name in other letters would overwrite the first file.
  const lower = name.toLowerCase();
  if (existing.some((n) => n.toLowerCase() === lower)) {
    return { error: `A board named "${name}" already exists.` };
  }
  return { name };
}

/** Writes a new, empty board. Throws if the name is not valid. */
export async function createBoard(
  storage: StorageAdapter,
  input: string,
  existing: readonly string[],
): Promise<BoardMeta> {
  const check = validateBoardName(input, existing);
  if ('error' in check) throw new Error(check.error);
  await storage.updateBoard(check.name, { nodes: [], edges: [] });
  return { id: check.name, name: check.name };
}
