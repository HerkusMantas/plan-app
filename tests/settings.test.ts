import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, parseSettings, type Settings } from '../src/settings/settings';

const fallback: Settings = { ...DEFAULT_SETTINGS, workspaceFolder: 'C:\\Boards' };

describe('parseSettings', () => {
  it('merges saved values over the defaults', () => {
    const { settings, warning } = parseSettings('{"snapToGrid": false}', fallback);
    expect(settings).toEqual({ ...fallback, snapToGrid: false });
    expect(warning).toBeNull();
  });

  it('falls back to defaults and returns a warning for broken JSON', () => {
    const { settings, warning } = parseSettings('{"snapToGrid": fal', fallback);
    expect(settings).toEqual(fallback);
    expect(warning).toMatch(/settings\.json/);
  });

  it('ignores values of the wrong type and names them in the warning', () => {
    const { settings, warning } = parseSettings('{"autosaveDelayMs": "fast"}', fallback);
    expect(settings.autosaveDelayMs).toBe(DEFAULT_SETTINGS.autosaveDelayMs);
    expect(warning).toMatch(/autosaveDelayMs/);
  });
});
