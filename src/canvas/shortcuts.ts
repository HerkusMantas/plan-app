/**
 * Returns true if `e` matches a shortcut written like `N`, `Ctrl+G` or `Ctrl+Shift+Z`.
 * `Ctrl` also matches the Cmd key, so shortcuts work unchanged on macOS.
 */
export function matchShortcut(e: KeyboardEvent, shortcut: string): boolean {
  const parts = shortcut.toLowerCase().split('+');
  const key = parts.pop();
  const needsCtrl = parts.includes('ctrl');
  const needsShift = parts.includes('shift');
  const needsAlt = parts.includes('alt');

  // Letters are compared by physical key (`e.code`), because `e.key` depends on the
  // active keyboard layout: with a Russian layout the Z key gives "я", and Ctrl+Z would
  // stop working for anyone who switches layouts while typing.
  const pressed = /^key[a-z]$/i.test(e.code) ? e.code.slice(3).toLowerCase() : e.key.toLowerCase();

  return (
    pressed === key &&
    (e.ctrlKey || e.metaKey) === needsCtrl &&
    e.shiftKey === needsShift &&
    e.altKey === needsAlt
  );
}
