// Lienzo desktop shell. All data stays on this machine:
// - SQLite database: <appData>/lienzo.db (tauri-plugin-sql)
// - media files:     <appData>/assets/
// - backups:         <appData>/backups/
use tauri::Manager;

/// Plays a YouTube video in its own window.
///
/// YouTube refuses embedded players on pages that are not served over http(s)
/// (the app runs on `tauri://localhost`, so the embed shows "error 153").
/// A separate window that loads youtube.com itself plays normally. That window
/// is not listed in any capability, so the remote page has no access to the app.
#[tauri::command]
async fn play_youtube(app: tauri::AppHandle, video_id: String, title: String) -> Result<(), String> {
    let valid = video_id.len() == 11 && video_id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
    if !valid {
        return Err("Identificador de vídeo no válido".into());
    }
    let label = format!("youtube-{video_id}");
    if let Some(w) = app.get_webview_window(&label) {
        let _ = w.show();
        let _ = w.set_focus();
        return Ok(());
    }
    let url = format!("https://www.youtube.com/watch?v={video_id}").parse::<tauri::Url>().map_err(|e| e.to_string())?;
    let title = if title.trim().is_empty() { "YouTube".to_string() } else { title };
    tauri::WebviewWindowBuilder::new(&app, label, tauri::WebviewUrl::External(url))
        .title(title)
        .inner_size(1120.0, 720.0)
        .min_inner_size(480.0, 320.0)
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![play_youtube])
        .run(tauri::generate_context!())
        .expect("error while running Lienzo");
}
