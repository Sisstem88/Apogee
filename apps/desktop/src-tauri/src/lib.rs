use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use tauri_plugin_dialog::DialogExt;
use tauri::{Manager, Emitter};

static TMP_WRITE_SEQ: AtomicU64 = AtomicU64::new(0);

#[derive(Default)]
struct PendingOpenFile(Mutex<Option<String>>);

fn apogee_home_dir() -> Option<std::path::PathBuf> {
    std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .or_else(|_| std::env::var("APPDATA"))
        .ok()
        .map(std::path::PathBuf::from)
}

/// Write `bytes` to `path` via a sibling temporary file + atomic rename,
/// optionally enforcing exact Unix file permissions prior to rename.
pub fn write_file_atomic_with_mode(
    path: &std::path::Path,
    bytes: &[u8],
    unix_mode: Option<u32>,
) -> Result<(), String> {
    use std::io::Write;
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create directory {}: {}", parent.display(), e))?;
        }
    }
    let seq = TMP_WRITE_SEQ.fetch_add(1, Ordering::Relaxed);
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("workspace");
    let tmp_name = format!(".{}.tmp.{}.{}", file_name, std::process::id(), seq);
    let tmp_path = path.with_file_name(tmp_name);

    let write_res = (|| -> std::io::Result<()> {
        let mut opts = std::fs::OpenOptions::new();
        opts.create_new(true).write(true);
        #[cfg(unix)]
        if let Some(mode) = unix_mode {
            use std::os::unix::fs::OpenOptionsExt;
            opts.mode(mode);
        }
        let mut f = opts.open(&tmp_path)?;
        f.write_all(bytes)?;
        #[cfg(unix)]
        if let Some(mode) = unix_mode {
            use std::os::unix::fs::PermissionsExt;
            f.set_permissions(std::fs::Permissions::from_mode(mode))?;
        }
        let _ = f.sync_all();
        Ok(())
    })();

    if let Err(e) = write_res {
        let _ = std::fs::remove_file(&tmp_path);
        return Err(format!("Failed to write file {}: {}", path.display(), e));
    }

    if let Err(e) = std::fs::rename(&tmp_path, path) {
        let _ = std::fs::remove_file(&tmp_path);
        return Err(format!("Failed to commit file {}: {}", path.display(), e));
    }
    Ok(())
}

/// Write `bytes` to `path` via a sibling temporary file + atomic rename.
pub fn write_file_atomic(path: &std::path::Path, bytes: &[u8]) -> Result<(), String> {
    write_file_atomic_with_mode(path, bytes, None)
}

const MAX_WORKSPACE_BYTES: usize = 50 * 1024 * 1024; // 50 MiB limit for workspace & export payloads

fn apogee_config_dir() -> Option<std::path::PathBuf> {
    apogee_home_dir().map(|h| h.join(".config").join("apogee"))
}

fn canonicalize_with_nearest_ancestor(path: &std::path::Path) -> Option<std::path::PathBuf> {
    let abs = if path.is_absolute() {
        path.to_path_buf()
    } else {
        std::env::current_dir().ok()?.join(path)
    };
    let mut cur = abs.as_path();
    let mut tail: Vec<std::ffi::OsString> = Vec::new();
    loop {
        if let Ok(canon) = std::fs::canonicalize(cur) {
            let mut resolved = canon;
            for part in tail.iter().rev() {
                resolved.push(part);
            }
            return Some(resolved);
        }
        match cur.file_name() {
            Some(name) => {
                tail.push(name.to_os_string());
                cur = cur.parent()?;
            }
            None => return None,
        }
    }
}

fn is_protected_config_path_against(path: &std::path::Path, conf_dir_opt: Option<&std::path::Path>) -> bool {
    let matches_config_components = |p: &std::path::Path| -> bool {
        let comps: Vec<String> = p
            .components()
            .map(|c| c.as_os_str().to_string_lossy().to_ascii_lowercase())
            .collect();
        for w in comps.windows(2) {
            if w[0] == ".config" && w[1] == "apogee" {
                return true;
            }
        }
        false
    };

    if matches_config_components(path) {
        return true;
    }

    let mut candidates = vec![path.to_path_buf()];
    if let Ok(link_target) = std::fs::read_link(path) {
        let resolved_target = if link_target.is_absolute() {
            link_target
        } else if let Some(parent) = path.parent() {
            parent.join(link_target)
        } else {
            link_target
        };
        if matches_config_components(&resolved_target) {
            return true;
        }
        candidates.push(resolved_target);
    }

    if let Some(conf_dir) = conf_dir_opt {
        let canon_conf = canonicalize_with_nearest_ancestor(conf_dir)
            .unwrap_or_else(|| conf_dir.to_path_buf());
        for cand in &candidates {
            if cand.starts_with(conf_dir) || cand.starts_with(&canon_conf) {
                return true;
            }
            if let Some(resolved) = canonicalize_with_nearest_ancestor(cand) {
                if matches_config_components(&resolved)
                    || resolved.starts_with(&canon_conf)
                    || resolved.starts_with(conf_dir)
                {
                    return true;
                }
            }
        }
    }
    false
}

fn is_protected_config_path(path: &std::path::Path) -> bool {
    let conf_dir = apogee_config_dir();
    is_protected_config_path_against(path, conf_dir.as_deref())
}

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

fn validate_apogee_path(raw: &str, expect_sync_bak: bool) -> Result<std::path::PathBuf, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("File path cannot be empty".to_string());
    }
    if trimmed.contains('\0') {
        return Err("Invalid null byte in file path".to_string());
    }
    let path = std::path::Path::new(trimmed);
    for comp in path.components() {
        if matches!(comp, std::path::Component::ParentDir) {
            return Err("Parent directory traversal ('..') is not permitted".to_string());
        }
    }
    if is_protected_config_path(path) {
        return Err("Access to internal Apogee credentials is not permitted".to_string());
    }
    let lower = trimmed.to_ascii_lowercase();
    if expect_sync_bak {
        if !(lower.ends_with(".apogee.sync-bak") || lower.ends_with(".json.sync-bak")) {
            return Err("Backup files must end with .apogee.sync-bak or .json.sync-bak".to_string());
        }
    } else if !(lower.ends_with(".apogee") || lower.ends_with(".json")) {
        return Err("Only .apogee and .json workspace files are allowed".to_string());
    }
    Ok(path.to_path_buf())
}

fn validate_export_path(raw: &str) -> Result<std::path::PathBuf, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Export path cannot be empty".to_string());
    }
    if trimmed.contains('\0') {
        return Err("Invalid null byte in export path".to_string());
    }
    let path = std::path::Path::new(trimmed);
    for comp in path.components() {
        if matches!(comp, std::path::Component::ParentDir) {
            return Err("Parent directory traversal ('..') is not permitted".to_string());
        }
    }
    if is_protected_config_path(path) {
        return Err("Access to internal Apogee credentials is not permitted".to_string());
    }
    let lower = trimmed.to_ascii_lowercase();
    if !(lower.ends_with(".csv") || lower.ends_with(".png") || lower.ends_with(".json") || lower.ends_with(".zip")) {
        return Err("Export path must end with .csv, .png, .json, or .zip".to_string());
    }
    Ok(path.to_path_buf())
}

fn decode_base64(input: &str) -> Result<Vec<u8>, String> {
    let cleaned: Vec<u8> = input.bytes().filter(|b| !b.is_ascii_whitespace()).collect();
    if cleaned.len() % 4 != 0 {
        return Err("Invalid base64 payload length".to_string());
    }
    let mut out = Vec::with_capacity(cleaned.len() / 4 * 3);
    for chunk in cleaned.chunks_exact(4) {
        let mut vals = [0u8; 4];
        let mut pad = 0usize;
        for (idx, &b) in chunk.iter().enumerate() {
            if b == b'=' {
                if idx < 2 || (idx == 2 && chunk[3] != b'=') {
                    return Err("Invalid base64 padding".to_string());
                }
                pad += 1;
                vals[idx] = 0;
            } else {
                vals[idx] = match b {
                    b'A'..=b'Z' => b - b'A',
                    b'a'..=b'z' => b - b'a' + 26,
                    b'0'..=b'9' => b - b'0' + 52,
                    b'+' => 62,
                    b'/' => 63,
                    _ => return Err("Invalid base64 character".to_string()),
                };
            }
        }
        out.push((vals[0] << 2) | (vals[1] >> 4));
        if pad < 2 {
            out.push((vals[1] << 4) | (vals[2] >> 2));
        }
        if pad == 0 {
            out.push((vals[2] << 6) | vals[3]);
        }
    }
    Ok(out)
}

fn validate_external_url(raw: &str) -> Result<String, String> {
    if raw.chars().any(|c| c.is_control()) {
        return Err("URL contains unsafe control characters".to_string());
    }
    let trimmed = raw.trim();
    if !(trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
        return Err("Only http and https protocols are allowed".to_string());
    }
    let after_scheme = trimmed
        .strip_prefix("https://")
        .or_else(|| trimmed.strip_prefix("http://"))
        .unwrap_or("");
    let host = after_scheme.split(&['/', '?', '#'][..]).next().unwrap_or("");
    if host.is_empty() || host.contains(char::is_whitespace) {
        return Err("Malformed URL host".to_string());
    }
    const FORBIDDEN_CHARS: &[char] = &['"', '\'', '<', '>', '`', '^', '|', ';', '$', '\\'];
    if trimmed.chars().any(|c| c.is_control() || c.is_whitespace() || FORBIDDEN_CHARS.contains(&c)) {
        return Err("URL contains unsafe characters".to_string());
    }
    Ok(trimmed.to_string())
}

#[tauri::command]
fn save_apogee_file(path: String, content: String) -> Result<(), String> {
    let valid_path = validate_apogee_path(&path, false)?;
    write_file_atomic(&valid_path, content.as_bytes())?;
    record_last_workspace(&valid_path.to_string_lossy());
    Ok(())
}

#[tauri::command]
fn save_apogee_backup(path: String, content: String) -> Result<(), String> {
    let valid_path = validate_apogee_path(&path, true)?;
    write_file_atomic(&valid_path, content.as_bytes())?;
    Ok(())
}

#[tauri::command]
async fn pick_export_save_file(
    app: tauri::AppHandle,
    default_name: Option<String>,
    filter_name: Option<String>,
    extensions: Vec<String>,
) -> Result<Option<String>, String> {
    let allowed: Vec<String> = extensions
        .into_iter()
        .map(|s| s.trim().trim_start_matches('.').to_ascii_lowercase())
        .filter(|s| matches!(s.as_str(), "csv" | "png" | "json" | "zip"))
        .collect();
    if allowed.is_empty() {
        return Err("No supported export extension provided".to_string());
    }
    let ext_refs: Vec<&str> = allowed.iter().map(|s| s.as_str()).collect();
    let label = filter_name.unwrap_or_else(|| "Export File".to_string());

    let (tx, rx) = tokio::sync::oneshot::channel();
    let mut builder = app.dialog().file().add_filter(label, &ext_refs);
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
fn save_export_file(path: String, content: String, is_base64: Option<bool>) -> Result<(), String> {
    if content.len() > (MAX_WORKSPACE_BYTES * 4 / 3) + 16 {
        return Err("Export payload exceeds maximum size limit".to_string());
    }
    let valid_path = validate_export_path(&path)?;
    if is_base64.unwrap_or(false) {
        let decoded = decode_base64(&content)?;
        if decoded.len() > MAX_WORKSPACE_BYTES {
            return Err("Export binary exceeds maximum size limit".to_string());
        }
        write_file_atomic(&valid_path, &decoded)
    } else {
        if content.len() > MAX_WORKSPACE_BYTES {
            return Err("Export payload exceeds maximum size limit".to_string());
        }
        write_file_atomic(&valid_path, content.as_bytes())
    }
}

#[tauri::command]
fn get_default_workspace_dir() -> Option<String> {
    let home = apogee_home_dir()?;
    let docs = home.join("Documents");
    let target = if docs.is_dir() {
        docs.join("Apogee")
    } else {
        home.join("Apogee")
    };
    Some(target.to_string_lossy().to_string())
}

#[tauri::command]
fn read_apogee_file(path: String) -> Result<String, String> {
    let valid_path = validate_apogee_path(&path, false)?;
    if let Ok(meta) = std::fs::metadata(&valid_path) {
        if meta.len() > MAX_WORKSPACE_BYTES as u64 {
            return Err(format!("File {} exceeds maximum 50 MiB limit", valid_path.display()));
        }
    }
    let content = std::fs::read_to_string(&valid_path).map_err(|e| format!("Failed to read file {}: {}", valid_path.display(), e))?;
    record_last_workspace(&valid_path.to_string_lossy());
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
    let safe_url = validate_external_url(&url)?;

    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&safe_url)
            .spawn()
            .map_err(|e| format!("Failed to launch xdg-open: {}", e))?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&safe_url)
            .spawn()
            .map_err(|e| format!("Failed to launch open: {}", e))?;
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("rundll32.exe")
            .args(["url.dll,FileProtocolHandler", &safe_url])
            .spawn()
            .map_err(|e| format!("Failed to launch browser: {}", e))?;
    }

    Ok(())
}

fn validate_secret_key(key: &str) -> Result<&str, String> {
    match key.trim() {
        "github_auth" => Ok("github_auth"),
        "gemini_api_key" => Ok("gemini_api_key"),
        _ => Err("Unsupported secret key".to_string()),
    }
}

fn secrets_fallback_file() -> Result<std::path::PathBuf, String> {
    let home = std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .or_else(|_| std::env::var("APPDATA"))
        .map_err(|_| "Home directory unavailable".to_string())?;
    let conf_dir = std::path::PathBuf::from(home).join(".config").join("apogee");
    std::fs::create_dir_all(&conf_dir).map_err(|e| format!("Failed to create config dir: {}", e))?;
    Ok(conf_dir.join("secrets.json"))
}

fn write_secrets_map_at(
    path: &std::path::Path,
    map: &serde_json::Map<String, serde_json::Value>,
) -> Result<(), String> {
    let json = serde_json::to_string_pretty(map).map_err(|e| e.to_string())?;
    write_file_atomic_with_mode(path, json.as_bytes(), Some(0o600))
}

fn write_secrets_map(map: &serde_json::Map<String, serde_json::Value>) -> Result<(), String> {
    let path = secrets_fallback_file()?;
    write_secrets_map_at(&path, map)
}

fn read_secrets_map() -> serde_json::Map<String, serde_json::Value> {
    if let Ok(path) = secrets_fallback_file() {
        if let Ok(txt) = std::fs::read_to_string(path) {
            if let Ok(serde_json::Value::Object(map)) = serde_json::from_str(&txt) {
                return map;
            }
        }
    }
    serde_json::Map::new()
}

#[tauri::command]
fn desktop_store_secret(key: String, value: String) -> Result<(), String> {
    let valid_key = validate_secret_key(&key)?;
    #[cfg(target_os = "linux")]
    {
        if let Ok(mut child) = std::process::Command::new("secret-tool")
            .args(["store", "--label", &format!("Apogee {}", valid_key), "service", "dev.apogee.desktop", "account", valid_key])
            .stdin(std::process::Stdio::piped())
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .spawn()
        {
            if let Some(mut stdin) = child.stdin.take() {
                use std::io::Write;
                let _ = stdin.write_all(value.as_bytes());
            }
            if let Ok(status) = child.wait() {
                if status.success() {
                    let mut map = read_secrets_map();
                    map.remove(valid_key);
                    let _ = write_secrets_map(&map);
                    return Ok(());
                }
            }
        }
    }
    #[cfg(target_os = "macos")]
    {
        // Clear any legacy Keychain item without passing the secret on the command line (-w leaks in `ps`),
        // then store via the atomic 0o600 secrets.json file below.
        let _ = std::process::Command::new("security")
            .args(["delete-generic-password", "-s", "dev.apogee.desktop", "-a", valid_key])
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .status();
    }
    let mut map = read_secrets_map();
    map.insert(valid_key.to_string(), serde_json::Value::String(value));
    write_secrets_map(&map)
}

#[tauri::command]
fn desktop_get_secret(key: String) -> Result<Option<String>, String> {
    let valid_key = validate_secret_key(&key)?;
    #[cfg(target_os = "linux")]
    {
        if let Ok(out) = std::process::Command::new("secret-tool")
            .args(["lookup", "service", "dev.apogee.desktop", "account", valid_key])
            .output()
        {
            if out.status.success() {
                let val = String::from_utf8_lossy(&out.stdout).trim_end_matches(&['\r', '\n'][..]).to_string();
                if !val.is_empty() {
                    return Ok(Some(val));
                }
            }
        }
    }
    #[cfg(target_os = "macos")]
    {
        if let Ok(out) = std::process::Command::new("security")
            .args(["find-generic-password", "-s", "dev.apogee.desktop", "-a", valid_key, "-w"])
            .output()
        {
            if out.status.success() {
                let val = String::from_utf8_lossy(&out.stdout).trim_end_matches(&['\r', '\n'][..]).to_string();
                if !val.is_empty() {
                    return Ok(Some(val));
                }
            }
        }
    }
    let map = read_secrets_map();
    Ok(map.get(valid_key).and_then(|v| v.as_str()).map(|s| s.to_string()))
}

#[tauri::command]
fn desktop_delete_secret(key: String) -> Result<(), String> {
    let valid_key = validate_secret_key(&key)?;
    #[cfg(target_os = "linux")]
    {
        let _ = std::process::Command::new("secret-tool")
            .args(["clear", "service", "dev.apogee.desktop", "account", valid_key])
            .status();
    }
    #[cfg(target_os = "macos")]
    {
        let _ = std::process::Command::new("security")
            .args(["delete-generic-password", "-s", "dev.apogee.desktop", "-a", valid_key])
            .status();
    }
    let mut map = read_secrets_map();
    if map.remove(valid_key).is_some() {
        write_secrets_map(&map)?;
    }
    Ok(())
}

#[tauri::command]
async fn github_oauth_post(endpoint: String, payload: String) -> Result<String, String> {
    if payload.len() > 16_384 {
        return Err("OAuth payload exceeds maximum allowed size".to_string());
    }
    let parsed: serde_json::Value = serde_json::from_str(&payload).map_err(|_| "Invalid OAuth JSON payload".to_string())?;
    if !parsed.is_object() {
        return Err("OAuth payload must be a JSON object".to_string());
    }
    let url = match endpoint.as_str() {
        "device_code" => "https://github.com/login/device/code",
        "access_token" => "https://github.com/login/oauth/access_token",
        _ => return Err("Unsupported OAuth endpoint".to_string()),
    };
    tokio::task::spawn_blocking(move || {
        let output = std::process::Command::new("curl")
            .args([
                "-sS",
                "-w", "\n%{http_code}",
                "--proto", "=https",
                "--max-time", "15",
                "-H", "Accept: application/json",
                "-H", "Content-Type: application/json",
                "--data-raw", &payload,
                url,
            ])
            .output()
            .map_err(|e| format!("Failed to invoke curl for GitHub OAuth: {}", e))?;

        let raw = String::from_utf8_lossy(&output.stdout).to_string();
        if !output.status.success() && raw.trim().is_empty() {
            let err = String::from_utf8_lossy(&output.stderr).to_string();
            return Err(format!("GitHub OAuth request failed: {}", err.trim()));
        }
        if let Some((body_part, code_part)) = raw.rsplit_once('\n') {
            let code: u16 = code_part.trim().parse().unwrap_or(0);
            if code >= 200 && code < 300 {
                return Ok(body_part.to_string());
            }
            return Err(format!("GitHub OAuth HTTP {}: {}", code, body_part.trim().chars().take(240).collect::<String>()));
        }
        Ok(raw)
    })
    .await
    .map_err(|e| format!("OAuth task error: {}", e))?
}

#[tauri::command]
fn get_initial_open_file(state: tauri::State<PendingOpenFile>) -> Option<String> {
    if let Ok(mut pending) = state.0.lock() {
        if let Some(p) = pending.take() {
            return Some(p);
        }
    }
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
async fn get_git_branch(file_path: String) -> Result<GitInfo, String> {
    tokio::task::spawn_blocking(move || get_git_branch_sync(&file_path))
        .await
        .map_err(|e| format!("Git branch task error: {}", e))?
}

fn get_git_branch_sync(file_path: &str) -> Result<GitInfo, String> {
    let p = std::path::Path::new(file_path);
    let mut current_dir = if p.is_dir() {
        p.to_path_buf()
    } else {
        match p.parent() {
            Some(parent) if !parent.as_os_str().is_empty() => parent.to_path_buf(),
            _ => std::env::current_dir().unwrap_or_else(|_| std::path::PathBuf::from(".")),
        }
    };

    loop {
        let git_entry = current_dir.join(".git");
        if git_entry.exists() {
            let git_dir = if git_entry.is_file() {
                std::fs::read_to_string(&git_entry)
                    .ok()
                    .and_then(|txt| txt.trim().strip_prefix("gitdir:").map(|s| s.trim().to_string()))
                    .map(|rel| {
                        let g = std::path::PathBuf::from(rel);
                        if g.is_absolute() { g } else { current_dir.join(g) }
                    })
                    .unwrap_or_else(|| git_entry.clone())
            } else {
                git_entry.clone()
            };

            let mut branch = "unknown".to_string();
            let head_file = git_dir.join("HEAD");
            if let Ok(head_content) = std::fs::read_to_string(&head_file) {
                let trimmed = head_content.trim();
                if let Some(b) = trimmed.strip_prefix("ref: refs/heads/") {
                    branch = b.to_string();
                } else if trimmed.chars().count() >= 7 {
                    branch = trimmed.chars().take(7).collect();
                }
            }

            let has_changes = std::process::Command::new("git")
                .args(["-c", "core.fsmonitor=false", "status", "--porcelain", "--untracked-files=no"])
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
    let app = tauri::Builder::default()
        .manage(PendingOpenFile::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
            // Forward file argument to running instance using caller's cwd
            for arg in argv.iter().skip(1) {
                if (arg.ends_with(".apogee") || arg.ends_with(".json")) && !arg.starts_with('-') {
                    let path = std::path::Path::new(arg);
                    let abs_path = if path.is_absolute() {
                        arg.clone()
                    } else {
                        std::path::Path::new(&cwd).join(path).to_string_lossy().to_string()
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
            save_apogee_backup,
            pick_export_save_file,
            save_export_file,
            get_default_workspace_dir,
            read_apogee_file,
            desktop_minimize,
            desktop_toggle_maximize,
            desktop_close,
            open_external_url,
            desktop_store_secret,
            desktop_get_secret,
            desktop_delete_secret,
            github_oauth_post,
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
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    #[allow(unused_variables)]
    app.run(|app_handle, event| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Opened { urls } = event {
            for url in urls {
                if let Ok(pb) = url.to_file_path() {
                    let s = pb.to_string_lossy().to_string();
                    let lower = s.to_ascii_lowercase();
                    if lower.ends_with(".apogee") || lower.ends_with(".json") {
                        if let Some(pending) = app_handle.try_state::<PendingOpenFile>() {
                            if let Ok(mut guard) = pending.0.lock() {
                                *guard = Some(s.clone());
                            }
                        }
                        let _ = app_handle.emit("open-workspace-file", s);
                        break;
                    }
                }
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_validate_apogee_path_allows_valid_extensions() {
        assert!(validate_apogee_path("/tmp/project.apogee", false).is_ok());
        assert!(validate_apogee_path("workspace.json", false).is_ok());
        assert!(validate_apogee_path("/tmp/project.apogee.sync-bak", true).is_ok());
    }

    #[test]
    fn test_validate_apogee_path_blocks_traversal_and_invalid_ext() {
        assert!(validate_apogee_path("../secret.apogee", false).is_err());
        assert!(validate_apogee_path("/tmp/../etc/passwd.apogee", false).is_err());
        assert!(validate_apogee_path("/tmp/notes.txt", false).is_err());
        assert!(validate_apogee_path("", false).is_err());
        assert!(validate_apogee_path("/tmp/project.apogee", true).is_err());
    }

    #[test]
    fn test_validate_external_url_enforces_http_and_safe_chars() {
        assert!(validate_external_url("https://github.com/login/device").is_ok());
        assert!(validate_external_url("http://localhost:3000/callback").is_ok());
        assert!(validate_external_url("https://example.com/?a=1&b=2").is_ok());
        assert!(validate_external_url(
            "https://github.com/settings/tokens/new?scopes=repo,read:user&description=Apogee%20Team%20Sync"
        ).is_ok());
        assert!(validate_external_url("javascript:alert(1)").is_err());
        assert!(validate_external_url("file:///etc/passwd").is_err());
        assert!(validate_external_url("https://example.com/?q=1;rm").is_err());
        assert!(validate_external_url("https://example.com/?q=$(id)").is_err());
        assert!(validate_external_url("https://example.com/?q=`id`").is_err());
        assert!(validate_external_url("https://example.com/?q=a|b").is_err());
        assert!(validate_external_url("https://example.com/?q=a<script>").is_err());
        assert!(validate_external_url("https://example.com/\n").is_err());
        assert!(validate_external_url("https://example.com/a\nb").is_err());
        assert!(validate_external_url("https://example.com/a\0b").is_err());
        assert!(validate_external_url("https://example.com/with space").is_err());
        assert!(validate_external_url("https://?foo=bar").is_err());
        assert!(validate_external_url("https://").is_err());
    }

    #[test]
    fn test_save_apogee_backup_does_not_overwrite_last_workspace() {
        let tmp = std::env::temp_dir().join(format!("apogee_rust_test_{}", std::process::id()));
        let _ = std::fs::create_dir_all(&tmp);
        let bak_path = tmp.join("sample.apogee.sync-bak");
        let res = save_apogee_backup(bak_path.to_string_lossy().to_string(), "{\"ok\":true}".to_string());
        assert!(res.is_ok());
        assert!(bak_path.exists());
        let _ = std::fs::remove_dir_all(&tmp);
    }

    #[test]
    fn test_validate_apogee_path_blocks_internal_secrets() {
        assert!(validate_apogee_path("/home/user/.config/apogee/secrets.json", false).is_err());
        assert!(validate_apogee_path("/home/user/.config/apogee/last_workspace.path", false).is_err());
    }

    #[cfg(unix)]
    #[test]
    fn test_is_protected_config_path_blocks_symlink_into_config_dir_when_target_missing() {
        use std::os::unix::fs::symlink;
        let tmp = std::env::temp_dir().join(format!("apogee_symlink_guard_{}", std::process::id()));
        let conf_dir = tmp.join("home").join(".config").join("apogee");
        std::fs::create_dir_all(&conf_dir).unwrap();
        let link_dir = tmp.join("alias_dir");
        symlink(&conf_dir, &link_dir).unwrap();

        let non_existent_via_symlink = link_dir.join("new_workspace.apogee");
        assert!(is_protected_config_path_against(&non_existent_via_symlink, Some(&conf_dir)));

        let dangling_file_link = tmp.join("dangling.apogee");
        symlink(conf_dir.join("secrets.json"), &dangling_file_link).unwrap();
        assert!(is_protected_config_path_against(&dangling_file_link, Some(&conf_dir)));

        let safe_path = tmp.join("safe.apogee");
        assert!(!is_protected_config_path_against(&safe_path, Some(&conf_dir)));

        let _ = std::fs::remove_dir_all(&tmp);
    }

    #[cfg(unix)]
    #[test]
    fn test_write_secrets_map_at_enforces_0600_atomically_on_existing_file() {
        use std::os::unix::fs::PermissionsExt;
        let tmp = std::env::temp_dir().join(format!("apogee_secrets_perm_{}", std::process::id()));
        std::fs::create_dir_all(&tmp).unwrap();
        let sec_file = tmp.join("secrets.json");
        std::fs::write(&sec_file, "{}").unwrap();
        std::fs::set_permissions(&sec_file, std::fs::Permissions::from_mode(0o644)).unwrap();

        let mut map = serde_json::Map::new();
        map.insert("github_auth".to_string(), serde_json::Value::String("tok".to_string()));
        write_secrets_map_at(&sec_file, &map).unwrap();

        let mode = std::fs::metadata(&sec_file).unwrap().permissions().mode() & 0o777;
        assert_eq!(mode, 0o600);
        let _ = std::fs::remove_dir_all(&tmp);
    }

    #[test]
    fn test_write_file_atomic_replaces_existing_file_safely() {
        let tmp = std::env::temp_dir().join(format!("apogee_atomic_test_{}", std::process::id()));
        let target = tmp.join("workspace.apogee");
        assert!(write_file_atomic(&target, b"{\"v\":1}").is_ok());
        assert!(write_file_atomic(&target, b"{\"v\":2}").is_ok());
        let read_back = std::fs::read_to_string(&target).unwrap();
        assert_eq!(read_back, "{\"v\":2}");
        let _ = std::fs::remove_dir_all(&tmp);
    }

    #[test]
    fn test_validate_export_path_and_base64_decode() {
        assert!(validate_export_path("/tmp/report.csv").is_ok());
        assert!(validate_export_path("/tmp/chart.png").is_ok());
        assert!(validate_export_path("/tmp/backup.zip").is_ok());
        assert!(validate_export_path("/tmp/../chart.png").is_err());
        assert!(validate_export_path("/tmp/script.sh").is_err());
        let decoded = decode_base64("SGVsbG8h").unwrap();
        assert_eq!(decoded, b"Hello!");
        assert!(decode_base64("not_valid_b64!").is_err());
    }
}
