import { isTauri } from '@tauri-apps/api/core';
import { MemoryAdapter } from './memory';
import { TauriFsAdapter } from './tauriFs';
import type { StorageAdapter } from './types';

export type { BoardMeta, StorageAdapter } from './types';
export { onAppClose } from './lifecycle';
export { createBoard, validateBoardName } from './boards';

/**
 * Picks the adapter once at startup. The rest of the app receives the adapter and never
 * checks which environment it's running in, so adding the web backend later means adding
 * one branch here.
 */
export function createStorage(workspaceFolder: string): StorageAdapter {
  if (isTauri()) return new TauriFsAdapter(workspaceFolder);
  return new MemoryAdapter();
}
