import { describe, expect, it } from 'vitest';
import { createBoard, validateBoardName } from '../src/storage/boards';
import { MemoryAdapter } from '../src/storage/memory';

describe('validateBoardName', () => {
  it('accepts a normal name and returns it trimmed', () => {
    expect(validateBoardName('  Week 1  ', [])).toEqual({ name: 'Week 1' });
  });

  it('rejects an empty name', () => {
    expect(validateBoardName('   ', [])).toHaveProperty('error');
  });

  it('rejects a name already in use, ignoring case', () => {
    // Windows and macOS file systems are case-insensitive, so "ideas" and "Ideas"
    // would be the same file.
    expect(validateBoardName('ideas', ['Ideas'])).toHaveProperty('error');
  });

  it('rejects characters Windows does not allow in file names', () => {
    expect(validateBoardName('Q1: goals', [])).toHaveProperty('error');
  });
});

describe('createBoard', () => {
  it('stores an empty board that listBoards then returns', async () => {
    const storage = new MemoryAdapter();
    const meta = await createBoard(storage, 'Ideas', []);
    expect(meta).toEqual({ id: 'Ideas', name: 'Ideas' });
    expect(await storage.listBoards()).toEqual([{ id: 'Ideas', name: 'Ideas' }]);
    expect(await storage.getBoard('Ideas')).toEqual({ nodes: [], edges: [] });
  });

  it('throws on an invalid name without writing anything', async () => {
    const storage = new MemoryAdapter();
    await expect(createBoard(storage, 'Ideas', ['ideas'])).rejects.toThrow();
    expect(await storage.listBoards()).toEqual([]);
  });
});
