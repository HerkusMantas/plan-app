use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Monitor, PhysicalPosition, PhysicalSize, Runtime, WebviewWindow};

/// Window size in logical pixels when there is no saved state. The width and height in
/// tauri.conf.json only apply while the window is still hidden; keep the two in sync.
const PREFERRED_WIDTH: f64 = 1280.0;
const PREFERRED_HEIGHT: f64 = 800.0;

/// Never cover more than this share of a small screen with a default-sized window, so
/// its edges and title bar stay reachable.
const MAX_SHARE: f64 = 0.9;

/// A rectangle in physical pixels, in the desktop's coordinate space (monitors left of
/// or above the primary one have negative coordinates).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Area {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

/// How the window was left, stored in window-state.json.
///
/// Position is an offset from the monitor's work area and everything is in logical
/// pixels. That way the same numbers mean "same spot, same size" on whichever monitor
/// the window opens on, whatever its resolution or scale.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct SavedState {
    pub is_maximized: bool,
    pub offset_x: f64,
    pub offset_y: f64,
    pub width: f64,
    pub height: f64,
}

/// The window rectangle centred in `work`, sized to the preferred logical size at the
/// monitor's `scale` and shrunk if the work area is smaller.
pub fn centered_in(work: Area, scale: f64, logical_width: f64, logical_height: f64) -> Area {
    let width = (logical_width * scale).min(work.width as f64 * MAX_SHARE).round() as u32;
    let height = (logical_height * scale).min(work.height as f64 * MAX_SHARE).round() as u32;
    Area {
        x: work.x + ((work.width - width) / 2) as i32,
        y: work.y + ((work.height - height) / 2) as i32,
        width,
        height,
    }
}

/// Where the window goes on the monitor with work area `work`: the saved spot and size if
/// there is one, otherwise centred. Always fully inside the work area, so a window saved
/// on a big monitor can't open partly off-screen on a small one.
pub fn restore_in(work: Area, scale: f64, saved: Option<SavedState>) -> Area {
    let Some(saved) = saved else {
        return centered_in(work, scale, PREFERRED_WIDTH, PREFERRED_HEIGHT);
    };
    let width = ((saved.width * scale).round() as u32).min(work.width);
    let height = ((saved.height * scale).round() as u32).min(work.height);
    let max_x = work.x + (work.width - width) as i32;
    let max_y = work.y + (work.height - height) as i32;
    Area {
        x: (work.x + (saved.offset_x * scale).round() as i32).clamp(work.x, max_x),
        y: (work.y + (saved.offset_y * scale).round() as i32).clamp(work.y, max_y),
        width,
        height,
    }
}

/// The inverse of `restore_in`: turns the window's physical rectangle on a monitor into
/// the monitor-independent form that is saved.
pub fn capture(work: Area, scale: f64, window: Area, is_maximized: bool) -> SavedState {
    SavedState {
        is_maximized,
        offset_x: (window.x - work.x) as f64 / scale,
        offset_y: (window.y - work.y) as f64 / scale,
        width: window.width as f64 / scale,
        height: window.height as f64 / scale,
    }
}

/// Parses window-state.json. Returns None for anything unusable, so a damaged or
/// hand-edited file means "open centred", never "fail to start".
pub fn parse_saved_state(text: &str) -> Option<SavedState> {
    let state: SavedState = serde_json::from_str(text).ok()?;
    let values = [state.offset_x, state.offset_y, state.width, state.height];
    let is_sane = values.iter().all(|v| v.is_finite()) && state.width >= 100.0 && state.height >= 100.0;
    is_sane.then_some(state)
}

pub fn work_area_of(monitor: &Monitor) -> Area {
    let work = monitor.work_area();
    Area { x: work.position.x, y: work.position.y, width: work.size.width, height: work.size.height }
}

/// Places the window on the monitor under the mouse cursor, using the saved state.
///
/// The app is started from a shortcut through PowerShell, npm and the Tauri CLI, and
/// Windows' "open on the monitor you launched from" hint doesn't survive that chain, so
/// without this the window always lands on the primary monitor. The cursor is still
/// where the user clicked the shortcut, which makes it the best signal we have.
pub fn place_on_cursor_monitor<R: Runtime>(
    app: &AppHandle<R>,
    window: &WebviewWindow<R>,
    saved: Option<SavedState>,
) -> tauri::Result<()> {
    let cursor = app.cursor_position()?;
    let monitor = match app.monitor_from_point(cursor.x, cursor.y)? {
        Some(m) => m,
        // The cursor can be outside every monitor for a moment while displays change.
        None => match app.primary_monitor()? {
            Some(m) => m,
            None => return Ok(()),
        },
    };

    // The work area excludes the taskbar, so offsets are measured from usable space.
    let target = restore_in(work_area_of(&monitor), monitor.scale_factor(), saved);

    // Move first, then size, then move again. When a window crosses to a monitor with a
    // different DPI scale, Windows rescales it on arrival, which would undo a size set
    // before the move and leave the window off its target.
    window.set_position(PhysicalPosition::new(target.x, target.y))?;
    window.set_size(PhysicalSize::new(target.width, target.height))?;
    window.set_position(PhysicalPosition::new(target.x, target.y))?;

    // Maximizing after placement means it maximizes on this monitor, and un-maximizing
    // later returns to the remembered normal size and spot.
    if saved.is_some_and(|s| s.is_maximized) {
        window.maximize()?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    const WORK_100: Area = Area { x: 0, y: 0, width: 1920, height: 1040 };

    #[test]
    fn centers_preferred_size_in_work_area() {
        let r = centered_in(WORK_100, 1.0, 1280.0, 800.0);
        assert_eq!(r, Area { x: 320, y: 120, width: 1280, height: 800 });
    }

    #[test]
    fn uses_monitor_offset_for_a_second_monitor_on_the_left() {
        let left = Area { x: -2560, y: 0, width: 2560, height: 1400 };
        let r = centered_in(left, 1.0, 1280.0, 800.0);
        assert_eq!(r.x, -2560 + (2560 - 1280) / 2);
        assert_eq!(r.y, (1400 - 800) / 2);
    }

    #[test]
    fn scales_size_on_high_dpi_monitor() {
        let work = Area { x: 1920, y: 0, width: 3840, height: 2100 };
        let r = centered_in(work, 1.5, 1280.0, 800.0);
        assert_eq!((r.width, r.height), (1920, 1200));
        assert_eq!(r.x, 1920 + (3840 - 1920) / 2);
    }

    #[test]
    fn shrinks_to_fit_a_small_screen() {
        let small = Area { x: 0, y: 0, width: 1280, height: 680 };
        let r = centered_in(small, 1.0, 1280.0, 800.0);
        assert!(r.width <= 1280 * 9 / 10 + 1 && r.height <= 680 * 9 / 10 + 1);
        assert!(r.x >= 0 && r.y >= 0);
    }

    // --- Remembered window state ---

    const SAVED: SavedState = SavedState { is_maximized: false, offset_x: 100.0, offset_y: 50.0, width: 900.0, height: 600.0 };

    #[test]
    fn restores_saved_offset_and_size_on_same_scale_monitor() {
        let r = restore_in(WORK_100, 1.0, Some(SAVED));
        assert_eq!(r, Area { x: 100, y: 50, width: 900, height: 600 });
    }

    #[test]
    fn restores_relative_to_the_cursor_monitor_not_the_old_one() {
        let right = Area { x: 1920, y: 0, width: 2560, height: 1400 };
        let r = restore_in(right, 1.0, Some(SAVED));
        assert_eq!((r.x, r.y), (1920 + 100, 50));
    }

    #[test]
    fn scales_saved_state_on_high_dpi_monitor() {
        let hi = Area { x: 0, y: 0, width: 3840, height: 2100 };
        let r = restore_in(hi, 2.0, Some(SAVED));
        assert_eq!(r, Area { x: 200, y: 100, width: 1800, height: 1200 });
    }

    #[test]
    fn keeps_a_restored_window_inside_a_smaller_monitor() {
        let saved = SavedState { offset_x: 1500.0, offset_y: 900.0, width: 1600.0, height: 1000.0, ..SAVED };
        let small = Area { x: 0, y: 0, width: 1280, height: 680 };
        let r = restore_in(small, 1.0, Some(saved));
        assert!(r.width <= small.width && r.height <= small.height);
        assert!(r.x >= 0 && r.y >= 0);
        assert!(r.x + r.width as i32 <= 1280 && r.y + r.height as i32 <= 680);
    }

    #[test]
    fn falls_back_to_centred_without_saved_state() {
        assert_eq!(restore_in(WORK_100, 1.0, None), centered_in(WORK_100, 1.0, 1280.0, 800.0));
    }

    #[test]
    fn capture_and_restore_round_trip() {
        let hi = Area { x: -3840, y: 0, width: 3840, height: 2100 };
        let window = Area { x: -3640, y: 100, width: 1800, height: 1200 };
        let saved = capture(hi, 2.0, window, true);
        assert!(saved.is_maximized);
        assert_eq!(restore_in(hi, 2.0, Some(saved)), window);
    }

    #[test]
    fn parse_rejects_broken_or_nonsense_files() {
        assert_eq!(parse_saved_state("{not json"), None);
        assert_eq!(parse_saved_state(r#"{"is_maximized":false,"offset_x":0,"offset_y":0,"width":-5,"height":600}"#), None);
        let ok = serde_json::to_string(&SAVED).unwrap();
        assert_eq!(parse_saved_state(&ok), Some(SAVED));
    }
}
