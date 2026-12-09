mod placement;
mod window_state;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let window = app
                .get_webview_window("main")
                .expect("tauri.conf.json must define a window labelled \"main\"");
            let saved = window_state::load(app.handle());
            // The window starts hidden (see tauri.conf.json) so it doesn't flash on the
            // primary monitor before it's moved. Placement is a nicety: if it fails, the
            // window still has to be shown, or the app would run with no visible window.
            if let Err(err) = placement::place_on_cursor_monitor(app.handle(), &window, saved) {
                eprintln!("Could not place the window on the cursor's monitor: {err}");
            }
            // Registered after placement so the moves above aren't recorded as user moves.
            window_state::track(app.handle(), &window, saved);
            window.show()?;
            window.set_focus()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Plan APP");
}
