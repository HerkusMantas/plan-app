// Without this, Windows opens a black console window next to the app in release builds.
// Debug builds keep the console so `println!` output is visible during `tauri dev`.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    plan_app_lib::run()
}
