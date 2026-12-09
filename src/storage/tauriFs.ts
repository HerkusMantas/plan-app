import { exists, mkdir, readDir, readTextFile, remove, rename, writeTextFile } from '@tauri-apps/plugin-fs';
import { join } from '@tauri-apps/api/path';
import { parseJsonCanvas, type JsonCanvas } from '../format/jsonCanvas';
import { FORBIDDEN_IN_FILE_NAMES } from './boards';
import type { BoardMeta, StorageAdapter } from './types';

const EXT = '.canvas';

// Board names come from the user, and a name like "Q1: goals" would otherwise fail to
// save only on Windows. New names are validated in boards.ts; this still covers boards
// whose ids came from elsewhere.
const FORBIDDEN = new RegExp(FORBIDDEN_IN_FILE_NAMES.source, 'g');

export function boardIdToFileName(id: string): string {
  return id.replace(FORBIDDEN, '_').trim() + EXT;
}

/** Stores each board as `<workspace>/<board>.canvas`. */
export class TauriFsAdapter implements StorageAdapter {
  constructor(private readonly workspaceFolder: string) {}

  private async ensureWorkspace(): Promise<void> {
    if (!(await exists(this.workspaceFolder))) {
      await mkdir(this.workspaceFolder, { recursive: true });
    }
  }

  private path(id: string): Promise<string> {
    return join(this.workspaceFolder, boardIdToFileName(id));
  }

  async listBoards(): Promise<BoardMeta[]> {
    await this.ensureWorkspace();
    const entries = await readDir(this.workspaceFolder);
    return entries
      .filter((e) => e.isFile && e.name.endsWith(EXT))
      .map((e) => {
        const id = e.name.slice(0, -EXT.length);
        return { id, name: id };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async getBoard(id: string): Promise<JsonCanvas> {
    const path = await this.path(id);
    if (!(await exists(path))) return { nodes: [], edges: [] };
    return parseJsonCanvas(await readTextFile(path));
  }

  async updateBoard(id: string, board: JsonCanvas): Promise<void> {
    await this.ensureWorkspace();
    const path = await this.path(id);
    const tmp = path + '.tmp';
    // Write to a temp file and rename it over the real one. Writing in place means a
    // crash or power cut mid-save leaves a truncated file, and the user loses the whole
    // board, not just the last change. Rename is atomic on NTFS, APFS and ext4.
    //
    // Tabs match Obsidian's own formatting, so saving a board doesn't produce a noisy
    // whole-file diff for users who keep their workspace in git.
    await writeTextFile(tmp, JSON.stringify(board, null, '\t'));
    await rename(tmp, path);
  }

  async deleteBoard(id: string): Promise<void> {
    const path = await this.path(id);
    if (await exists(path)) await remove(path);
  }
}
