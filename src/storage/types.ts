import type { JsonCanvas } from '../format/jsonCanvas';

export interface BoardMeta {
  /** File name without the `.canvas` extension. */
  id: string;
  name: string;
}

/**
 * The only way the app reads or writes boards. The desktop app, the browser dev build
 * and the future web app differ only in which adapter they pass in.
 */
export interface StorageAdapter {
  listBoards(): Promise<BoardMeta[]>;
  getBoard(id: string): Promise<JsonCanvas>;
  updateBoard(id: string, board: JsonCanvas): Promise<void>;
  deleteBoard(id: string): Promise<void>;
}
