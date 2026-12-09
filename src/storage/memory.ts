import type { JsonCanvas } from '../format/jsonCanvas';
import type { BoardMeta, StorageAdapter } from './types';

/** Used by `npm run dev` in a plain browser and by tests. Data is lost on reload. */
export class MemoryAdapter implements StorageAdapter {
  private boards = new Map<string, string>();

  async listBoards(): Promise<BoardMeta[]> {
    return [...this.boards.keys()].sort().map((id) => ({ id, name: id }));
  }

  async getBoard(id: string): Promise<JsonCanvas> {
    const text = this.boards.get(id);
    if (text === undefined) return { nodes: [], edges: [] };
    // Stored as a string and parsed on every load so callers can never mutate the
    // stored copy, which mirrors how the file-backed adapter behaves.
    return JSON.parse(text) as JsonCanvas;
  }

  async updateBoard(id: string, board: JsonCanvas): Promise<void> {
    this.boards.set(id, JSON.stringify(board));
  }

  async deleteBoard(id: string): Promise<void> {
    this.boards.delete(id);
  }
}
