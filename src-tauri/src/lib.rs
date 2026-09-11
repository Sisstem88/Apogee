use tauri_plugin_dialog::DialogExt;

#[tauri::command]
async fn pick_apogee_open_file(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog().file()
        .add_filter("Apogee Workspace (*.apogee, *.json)", &["apogee", "json"])
        .pick_file(move |file_path| {
            let path = file_path.and_then(|p| p.into_path().ok().map(|pb| pb.to_string_lossy().to_string()));
            let _ = tx.send(path);
        });
    rx.await.map_err(|e| format!("Dialog communication error: {}", e))
}

#[tauri::command]
async fn pick_apogee_save_file(app: tauri::AppHandle, default_name: Option<String>) -> Result<Option<String>, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    let mut builder = app.dialog().file()
        .add_filter("Apogee Workspace (*.apogee)", &["apogee"])
        .add_filter("JSON Backup (*.json)", &["json"]);
    if let Some(name) = default_name {
        builder = builder.set_file_name(name);
    }
    builder.save_file(move |file_path| {
        let path = file_path.and_then(|p| p.into_path().ok().map(|pb| pb.to_string_lossy().to_string()));
        let _ = tx.send(path);
    });
    rx.await.map_err(|e| format!("Dialog communication error: {}", e))
}

#[tauri::command]
fn save_apogee_file(path: String, content: String) -> Result<(), String> {
    if let Some(parent) = std::path::Path::new(&path).parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    std::fs::write(&path, content).map_err(|e| format!("Failed to write file {}: {}", path, e))
}

#[tauri::command]
fn read_apogee_file(path: String) -> Result<String, String> {
    std::fs::read_to_string(&path).map_err(|e| format!("Failed to read file {}: {}", path, e))
}

#[tauri::command]
fn desktop_minimize(window: tauri::Window) -> Result<(), String> {
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
fn desktop_toggle_maximize(window: tauri::Window) -> Result<(), String> {
    if window.is_maximized().unwrap_or(false) {
        window.unmaximize().map_err(|e| e.to_string())
    } else {
        window.maximize().map_err(|e| e.to_string())
    }
}

#[tauri::command]
fn desktop_close(window: tauri::Window) -> Result<(), String> {
    window.close().map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            pick_apogee_open_file,
            pick_apogee_save_file,
            save_apogee_file,
            read_apogee_file,
            desktop_minimize,
            desktop_toggle_maximize,
            desktop_close
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
