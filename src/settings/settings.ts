import { isTauri } from '@tauri-apps/api/core';
import { appConfigDir, documentDir, join } from '@tauri-apps/api/path';
import { exists, readTextFile } from '@tauri-apps/plugin-fs';

export interface Settings {
  workspaceFolder: string;
  autosaveDelayMs: number;
  snapToGrid: boolean;
}

export const DEFAULT_SETTINGS: Omit<Settings, 'workspaceFolder'> = {
  autosaveDelayMs: 1000,
  snapToGrid: true,
};

export interface LoadedSettings {
  settings: Settings;
  /** Shown to the user when settings.json could not be used as written. */
  warning: string | null;
}

const EXPECTED_TYPES: Record<keyof Settings, 'string' | 'number' | 'boolean'> = {
  workspaceFolder: 'string',
  autosaveDelayMs: 'number',
  snapToGrid: 'boolean',
};

/**
 * Merges settings.json over `fallback`. Never throws: a hand-edited file with a typo must
 * not stop the app from starting, so problems are returned as a warning for the UI.
 */
export function parseSettings(text: string, fallback: Settings): LoadedSettings {
  let saved: unknown;
  try {
    saved = JSON.parse(text);
  } catch {
    return {
      settings: fallback,
      warning: 'settings.json is not valid JSON, so default settings are in use. Fix or delete the file and restart.',
    };
  }
  if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) {
    return { settings: fallback, warning: 'settings.json must contain a JSON object. Default settings are in use.' };
  }

  // Values are checked one by one so a single bad value doesn't discard the rest. Merging
  // over defaults also gives settings added in newer versions a value for users who still
  // have an older settings.json.
  const settings: Settings = { ...fallback };
  const invalid: string[] = [];
  for (const key of Object.keys(EXPECTED_TYPES) as (keyof Settings)[]) {
    if (!(key in saved)) continue;
    const value: unknown = (saved as Record<string, unknown>)[key];
    if (typeof value === EXPECTED_TYPES[key]) {
      (settings as unknown as Record<string, unknown>)[key] = value;
    } else {
      invalid.push(key);
    }
  }

  return {
    settings,
    warning: invalid.length
      ? `settings.json has invalid values for ${invalid.join(', ')}. Their defaults are in use.`
      : null,
  };
}

/**
 * Reads `settings.json` from the app config folder (on Windows:
 * %APPDATA%\com.planapp.desktop). The folder name comes from `identifier` in
 * tauri.conf.json, which is why that identifier must never change after release.
 */
export async function loadSettings(): Promise<LoadedSettings> {
  if (!isTauri()) {
    return { settings: { ...DEFAULT_SETTINGS, workspaceFolder: '(in memory)' }, warning: null };
  }

  // The default workspace must match the fs scope in src-tauri/capabilities/default.json.
  // Pointing workspaceFolder anywhere else needs that scope widened first, or every
  // read and write will be rejected by Tauri.
  const fallback: Settings = {
    ...DEFAULT_SETTINGS,
    workspaceFolder: await join(await documentDir(), 'Plan APP'),
  };

  const file = await join(await appConfigDir(), 'settings.json');
  if (!(await exists(file))) return { settings: fallback, warning: null };
  return parseSettings(await readTextFile(file), fallback);
}
