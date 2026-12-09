import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';

/**
 * Runs `flush` when the user closes the desktop window, and keeps the window open if it
 * returns false. Returns a function that removes the listener.
 *
 * Lives in storage/ because only storage/ and settings/ may import Tauri APIs.
 */
export function onAppClose(flush: () => Promise<boolean>): () => void {
  // In the browser build boards live in memory and are gone on reload anyway, and
  // `beforeunload` can't wait for an async write, so there is nothing useful to do.
  if (!isTauri()) return () => {};

  let unlisten: (() => void) | null = null;
  let isDisposed = false;
  // Tauri awaits this handler before destroying the window. That wait is what lets the
  // last edit reach disk when the window closes inside the autosave delay.
  // Requires the `core:window:allow-destroy` permission in src-tauri/capabilities.
  void getCurrentWindow()
    .onCloseRequested(async (event) => {
      if (!(await flush())) event.preventDefault();
    })
    .then((fn) => {
      // React StrictMode mounts, unmounts and remounts effects in development. If the
      // cleanup ran before registration finished, unlisten now or two handlers stay active.
      if (isDisposed) fn();
      else unlisten = fn;
    });

  return () => {
    isDisposed = true;
    unlisten?.();
  };
}
