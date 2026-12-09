import { describe, expect, it } from 'vitest';
import { matchShortcut } from '../src/canvas/shortcuts';

const key = (init: KeyboardEventInit) => new KeyboardEvent('keydown', init);

describe('matchShortcut', () => {
  it('matches by physical key regardless of layout', () => {
    expect(matchShortcut(key({ key: 'я', code: 'KeyZ', ctrlKey: true }), 'Ctrl+Z')).toBe(true);
  });
  it('requires exact modifiers', () => {
    expect(matchShortcut(key({ key: 'z', code: 'KeyZ', ctrlKey: true, shiftKey: true }), 'Ctrl+Z')).toBe(false);
    expect(matchShortcut(key({ key: 'g', code: 'KeyG' }), 'G')).toBe(true);
  });
  it('treats Cmd as Ctrl', () => {
    expect(matchShortcut(key({ key: 'z', code: 'KeyZ', metaKey: true }), 'Ctrl+Z')).toBe(true);
  });
});
