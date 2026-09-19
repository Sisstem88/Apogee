use tauri_plugin_dialog::DialogExt;
use tauri::{Manager, Emitter};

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

fn record_last_workspace(path: &str) {
    if let Ok(home) = std::env::var("HOME") {
        let conf_dir = std::path::PathBuf::from(home).join(".config/apogee");
        let _ = std::fs::create_dir_all(&conf_dir);
        let _ = std::fs::write(conf_dir.join("last_workspace.path"), path);
    }
}

#[tauri::command]
fn save_apogee_file(path: String, content: String) -> Result<(), String> {
    if let Some(parent) = std::path::Path::new(&path).parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    std::fs::write(&path, &content).map_err(|e| format!("Failed to write file {}: {}", path, e))?;
    record_last_workspace(&path);
    Ok(())
}

#[tauri::command]
fn read_apogee_file(path: String) -> Result<String, String> {
    let content = std::fs::read_to_string(&path).map_err(|e| format!("Failed to read file {}: {}", path, e))?;
    record_last_workspace(&path);
    Ok(content)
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

#[tauri::command]
fn get_initial_open_file() -> Option<String> {
    for arg in std::env::args().skip(1) {
        if (arg.ends_with(".apogee") || arg.ends_with(".json")) && !arg.starts_with('-') {
            let path = std::path::Path::new(&arg);
            if path.exists() {
                if let Ok(abs) = std::fs::canonicalize(path) {
                    return Some(abs.to_string_lossy().to_string());
                }
                return Some(arg);
            }
        }
    }
    None
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
            // Forward file argument to running instance
            for arg in argv.iter().skip(1) {
                if (arg.ends_with(".apogee") || arg.ends_with(".json")) && !arg.starts_with('-') {
                    let path = std::path::Path::new(arg);
                    let abs_path = if path.is_absolute() {
                        arg.clone()
                    } else if let Ok(cwd_buf) = std::env::current_dir() {
                        cwd_buf.join(path).to_string_lossy().to_string()
                    } else {
                        arg.clone()
                    };
                    let _ = app.emit("open-workspace-file", abs_path);
                    break;
                }
            }
        }))
        .invoke_handler(tauri::generate_handler![
            pick_apogee_open_file,
            pick_apogee_save_file,
            save_apogee_file,
            read_apogee_file,
            desktop_minimize,
            desktop_toggle_maximize,
            desktop_close,
            get_initial_open_file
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
