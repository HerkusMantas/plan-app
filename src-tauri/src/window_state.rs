use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use tauri::{AppHandle, Manager, Runtime, WebviewWindow, WindowEvent};

use crate::placement::{self, Area, SavedState};

const FILE_NAME: &str = "window-state.json";

fn state_file<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<PathBuf> {
    // Same folder as settings.json, which the README tells users about.
    Ok(app.path().app_config_dir()?.join(FILE_NAME))
}

pub fn load<R: Runtime>(app: &AppHandle<R>) -> Option<SavedState> {
    let text = fs::read_to_string(state_file(app).ok()?).ok()?;
    placement::parse_saved_state(&text)
}

fn store<R: Runtime>(app: &AppHandle<R>, state: SavedState) -> Result<(), Box<dyn std::error::Error>> {
    let path = state_file(app)?;
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    // Temp file + rename, so a crash mid-write can't leave a half-written file behind.
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, serde_json::to_string_pretty(&state)?)?;
    fs::rename(&tmp, &path)?;
    Ok(())
}

/// Reads the window's current normal (not maximized or minimized) bounds relative to the
/// monitor it's on. None while maximized or minimized, because those bounds are not the
/// ones to restore: a minimized window on Windows reports a position of (-32000, -32000).
fn normal_bounds<R: Runtime>(window: &WebviewWindow<R>) -> Option<SavedState> {
    if window.is_maximized().ok()? || window.is_minimized().ok()? {
        return None;
    }
    let monitor = window.current_monitor().ok()??;
    let pos = window.outer_position().ok()?;
    let size = window.outer_size().ok()?;
    let rect = Area { x: pos.x, y: pos.y, width: size.width, height: size.height };
    Some(placement::capture(placement::work_area_of(&monitor), monitor.scale_factor(), rect, false))
}

fn default_bounds<R: Runtime>(window: &WebviewWindow<R>) -> Option<SavedState> {
    let monitor = window.current_monitor().ok()??;
    let work = placement::work_area_of(&monitor);
    let scale = monitor.scale_factor();
    Some(placement::capture(work, scale, placement::restore_in(work, scale, None), false))
}

/// Tracks the window's normal bounds as it moves and resizes, and writes them, plus
/// whether it is maximized, when the user closes it.
///
/// Normal bounds are tracked continuously rather than read at close time, because a
/// maximized window can't report the size it will return to when un-maximized.
pub fn track<R: Runtime>(app: &AppHandle<R>, window: &WebviewWindow<R>, initial: Option<SavedState>) {
    let last_normal = Arc::new(Mutex::new(initial));
    let app = app.clone();
    let tracked = window.clone();
    window.on_window_event(move |event| match event {
        WindowEvent::Moved(_) | WindowEvent::Resized(_) => {
            if let Some(bounds) = normal_bounds(&tracked) {
                if let Ok(mut last) = last_normal.lock() {
                    *last = Some(bounds);
                }
            }
        }
        WindowEvent::CloseRequested { .. } => {
            let last = last_normal.lock().ok().and_then(|last| *last);
            // Current bounds win if the window is normal now (also covers a window that
            // was never moved, so no Moved event recorded anything). A window that was
            // maximized the whole session falls back to the default size and spot, so
            // un-maximizing it next time still gives a sensible window.
            let Some(mut state) = normal_bounds(&tracked).or(last).or_else(|| default_bounds(&tracked)) else {
                return;
            };
            state.is_maximized = tracked.is_maximized().unwrap_or(false);
            // Remembering the window's spot is a convenience. If it can't be written
            // (disk full, permissions), the close must still go ahead, so the error is
            // reported to stderr and the next launch simply opens centred.
            if let Err(err) = store(&app, state) {
                eprintln!("Could not save the window position: {err}");
            }
        }
        _ => {}
    });
}
