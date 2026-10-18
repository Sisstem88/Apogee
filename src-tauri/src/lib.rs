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
    let home = std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .or_else(|_| std::env::var("APPDATA"));

    if let Ok(h) = home {
        let conf_dir = std::path::PathBuf::from(h).join(".config").join("apogee");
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
fn open_external_url(url: String) -> Result<(), String> {
    if !url.starts_with("https://") && !url.starts_with("http://") {
        return Err("Only http and https protocols are allowed".to_string());
    }

    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&url)
            .spawn()
            .map_err(|e| format!("Failed to launch xdg-open: {}", e))?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&url)
            .spawn()
            .map_err(|e| format!("Failed to launch open: {}", e))?;
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", &url])
            .spawn()
            .map_err(|e| format!("Failed to launch browser: {}", e))?;
    }

    Ok(())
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

#[derive(serde::Serialize, Clone, Debug)]
pub struct GitInfo {
    pub is_repo: bool,
    pub branch: String,
    pub has_changes: bool,
    pub repo_root: String,
}

#[tauri::command]
fn get_git_branch(file_path: String) -> Result<GitInfo, String> {
    let p = std::path::Path::new(&file_path);
    let mut current_dir = if p.is_dir() {
        p.to_path_buf()
    } else {
        p.parent().unwrap_or(p).to_path_buf()
    };

    loop {
        let git_dir = current_dir.join(".git");
        if git_dir.exists() {
            let mut branch = "unknown".to_string();
            let head_file = git_dir.join("HEAD");
            if let Ok(head_content) = std::fs::read_to_string(&head_file) {
                let trimmed = head_content.trim();
                if let Some(b) = trimmed.strip_prefix("ref: refs/heads/") {
                    branch = b.to_string();
                } else if trimmed.len() >= 7 {
                    branch = trimmed[..7].to_string();
                }
            }

            let has_changes = std::process::Command::new("git")
                .args(["status", "--porcelain", "--untracked-files=no"])
                .current_dir(&current_dir)
                .output()
                .map(|out| !out.stdout.is_empty())
                .unwrap_or(false);

            return Ok(GitInfo {
                is_repo: true,
                branch,
                has_changes,
                repo_root: current_dir.to_string_lossy().to_string(),
            });
        }

        if !current_dir.pop() {
            break;
        }
    }

    Ok(GitInfo {
        is_repo: false,
        branch: String::new(),
        has_changes: false,
        repo_root: String::new(),
    })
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
            open_external_url,
            get_initial_open_file,
            get_git_branch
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
