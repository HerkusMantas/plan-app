use tauri::{AppHandle, PhysicalPosition, PhysicalSize, Runtime, WebviewWindow};

/// Window size in logical pixels after placement. The width and height in tauri.conf.json
/// only apply while the window is still hidden; keep the two in sync.
const PREFERRED_WIDTH: f64 = 1280.0;
const PREFERRED_HEIGHT: f64 = 800.0;

/// Never cover more than this share of a small screen, so the window's edges and title
/// bar stay reachable.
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

/// Moves the window to the centre of the monitor under the mouse cursor.
///
/// The app is started from a shortcut through PowerShell, npm and the Tauri CLI, and
/// Windows' "open on the monitor you launched from" hint doesn't survive that chain, so
/// without this the window always lands on the primary monitor. The cursor is still
/// where the user clicked the shortcut, which makes it the best signal we have.
pub fn place_on_cursor_monitor<R: Runtime>(app: &AppHandle<R>, window: &WebviewWindow<R>) -> tauri::Result<()> {
    let cursor = app.cursor_position()?;
    let monitor = match app.monitor_from_point(cursor.x, cursor.y)? {
        Some(m) => m,
        // The cursor can be outside every monitor for a moment while displays change.
        None => match app.primary_monitor()? {
            Some(m) => m,
            None => return Ok(()),
        },
    };

    // Work area excludes the taskbar, so the window is centred in the usable space.
    let work = monitor.work_area();
    let target = centered_in(
        Area { x: work.position.x, y: work.position.y, width: work.size.width, height: work.size.height },
        monitor.scale_factor(),
        PREFERRED_WIDTH,
        PREFERRED_HEIGHT,
    );

    // Move first, then size, then move again. When a window crosses to a monitor with a
    // different DPI scale, Windows rescales it on arrival, which would undo a size set
    // before the move and leave the window off-centre.
    window.set_position(PhysicalPosition::new(target.x, target.y))?;
    window.set_size(PhysicalSize::new(target.width, target.height))?;
    window.set_position(PhysicalPosition::new(target.x, target.y))?;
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
}
