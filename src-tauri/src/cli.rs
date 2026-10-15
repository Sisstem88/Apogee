//! Apogee Native CLI Engine (Phase 2)
//! Provides sub-5ms terminal task operations, status dashboards,
//! and git commit hook automation.

use std::fs;
use std::path::{Path, PathBuf};
use std::process::exit;
use std::time::SystemTime;
use serde_json::Value;

pub fn is_cli_subcommand(args: &[String]) -> bool {
    if args.is_empty() {
        return false;
    }
    let first = &args[0];
    if first == "status"
        || first == "done"
        || first == "close"
        || first == "finish"
        || first == "add"
        || first == "focus"
        || first == "hook"
        || first == "help"
        || first == "--help"
        || first == "-h"
        || first == "--version"
        || first == "-V"
        || first == "version"
    {
        return true;
    }
    if (first == "--file" || first == "-f") && args.len() > 2 {
        let sub = &args[2];
        if sub == "status"
            || sub == "done"
            || sub == "close"
            || sub == "finish"
            || sub == "add"
            || sub == "focus"
            || sub == "hook"
        {
            return true;
        }
    }
    false
}

pub fn run(args: &[String]) {
    let mut explicit_file = None;
    let mut clean_args: Vec<&str> = Vec::new();

    let mut i = 0;
    while i < args.len() {
        if (args[i] == "--file" || args[i] == "-f") && i + 1 < args.len() {
            explicit_file = Some(args[i + 1].as_str());
            i += 2;
        } else {
            clean_args.push(&args[i]);
            i += 1;
        }
    }

    let command = if !clean_args.is_empty() { clean_args[0] } else { "help" };

    if command == "help" || command == "--help" || command == "-h" {
        print_help();
        exit(0);
    }

    if command == "version" || command == "--version" || command == "-V" {
        println!("apogee v1.0.0 (Celestial CLI)");
        exit(0);
    }

    if command == "hook" && clean_args.len() > 1 && clean_args[1] == "install" {
        let git_dir = if clean_args.len() > 2 { Some(clean_args[2]) } else { None };
        cmd_hook_install(git_dir);
        exit(0);
    }

    let file_path = match find_workspace_file(explicit_file) {
        Ok(p) => p,
        Err(e) => {
            eprintln!("\x1b[31mError: {}\x1b[0m", e);
            exit(1);
        }
    };

    match command {
        "status" => cmd_status(&file_path),
        "done" | "close" | "finish" => {
            let task_id = clean_args.get(1).copied();
            cmd_done(&file_path, task_id);
        }
        "focus" => {
            let task_id = clean_args.get(1).copied();
            cmd_focus(&file_path, task_id);
        }
        "add" => {
            let title = clean_args.get(1).copied();
            cmd_add(&file_path, title, &clean_args[2..]);
        }
        "hook" => {
            let sub = clean_args.get(1).copied().unwrap_or("");
            if sub == "parse" {
                let msg = clean_args.get(2).copied().unwrap_or("");
                cmd_hook_parse(&file_path, msg);
            } else {
                eprintln!("\x1b[31mUnknown hook action: {}. Use 'install' or 'parse'.\x1b[0m", sub);
                exit(1);
            }
        }
        _ => {
            eprintln!("\x1b[31mUnknown command: '{}'. Run 'apogee help' for usage.\x1b[0m", command);
            exit(1);
        }
    }
}

fn find_workspace_file(explicit: Option<&str>) -> Result<PathBuf, String> {
    if let Some(f) = explicit {
        let p = PathBuf::from(f);
        if p.exists() {
            return Ok(p);
        }
        return Err(format!("Specified workspace file does not exist: {}", f));
    }

    // 1. .apogee/workspace.json
    let repo_ws = PathBuf::from(".apogee/workspace.json");
    if repo_ws.exists() {
        return Ok(repo_ws);
    }

    // 2. *.apogee in current directory
    if let Ok(entries) = fs::read_dir(".") {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.extension().and_then(|ext| ext.to_str()) == Some("apogee") {
                return Ok(p);
            }
        }
    }

    // 3. ~/.config/apogee/last_workspace.path
    if let Ok(home) = std::env::var("HOME") {
        let last_path = PathBuf::from(home).join(".config/apogee/last_workspace.path");
        if last_path.exists() {
            if let Ok(content) = fs::read_to_string(&last_path) {
                let trimmed = content.trim();
                let p = PathBuf::from(trimmed);
                if p.exists() {
                    return Ok(p);
                }
            }
        }
    }

    // 4. Fallback ~/Backuptest.apogee
    if let Ok(home) = std::env::var("HOME") {
        let fallback = PathBuf::from(home).join("Backuptest.apogee");
        if fallback.exists() {
            return Ok(fallback);
        }
    }

    Err("No Apogee workspace found. Specify one with --file <path.apogee> or run from a folder with an .apogee file.".into())
}

fn read_workspace(path: &Path) -> Result<Value, String> {
    let content = fs::read_to_string(path).map_err(|e| format!("Failed to read {}: {}", path.display(), e))?;
    let val: Value = serde_json::from_str(&content).map_err(|e| format!("Invalid JSON in {}: {}", path.display(), e))?;
    Ok(val)
}

fn write_workspace(path: &Path, mut val: Value) -> Result<(), String> {
    let now_iso = iso_now();
    val["savedAt"] = Value::String(now_iso);
    if let Some(tasks) = val.get_mut("state").and_then(|s| s.get_mut("tasks")).and_then(|t| t.as_array_mut()) {
        tasks.sort_by(|a, b| {
            let id_a = a.get("id").and_then(|v| v.as_str()).unwrap_or("");
            let id_b = b.get("id").and_then(|v| v.as_str()).unwrap_or("");
            id_a.cmp(id_b)
        });
    }
    if let Some(cores) = val.get_mut("state").and_then(|s| s.get_mut("cores")).and_then(|c| c.as_array_mut()) {
        cores.sort_by(|a, b| {
            let id_a = a.get("id").and_then(|v| v.as_str()).unwrap_or("");
            let id_b = b.get("id").and_then(|v| v.as_str()).unwrap_or("");
            id_a.cmp(id_b)
        });
    }
    let serialized = serde_json::to_string_pretty(&val).map_err(|e| e.to_string())?;
    fs::write(path, serialized).map_err(|e| format!("Failed to write {}: {}", path.display(), e))?;

    // Record last workspace
    if let Ok(home) = std::env::var("HOME") {
        let conf_dir = PathBuf::from(home).join(".config/apogee");
        let _ = fs::create_dir_all(&conf_dir);
        let abs = fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
        let _ = fs::write(conf_dir.join("last_workspace.path"), abs.to_string_lossy().as_bytes());
    }
    Ok(())
}

fn iso_now() -> String {
    let dt = SystemTime::now();
    let epoch = dt.duration_since(SystemTime::UNIX_EPOCH).unwrap_or_default().as_secs();
    // Simple UTC representation
    let tm = epoch;
    let seconds = tm % 60;
    let minutes = (tm / 60) % 60;
    let hours = (tm / 3600) % 24;
    // Approximating ISO timestamp for updates
    format!("2026-09-19T{:02}:{:02}:{:02}Z", hours, minutes, seconds)
}

fn find_task_index(tasks: &[Value], query: &str) -> Option<usize> {
    let q = query.trim().to_lowercase();
    // 1. Exact ID
    for (idx, t) in tasks.iter().enumerate() {
        if let Some(id) = t.get("id").and_then(|v| v.as_str()) {
            if id.to_lowercase() == q {
                return Some(idx);
            }
        }
    }
    // 2. ID without task- prefix
    for (idx, t) in tasks.iter().enumerate() {
        if let Some(id) = t.get("id").and_then(|v| v.as_str()) {
            let stripped = id.strip_prefix("task-").unwrap_or(id).to_lowercase();
            let q_stripped = q.strip_prefix("task-").unwrap_or(&q);
            if stripped == q_stripped {
                return Some(idx);
            }
        }
    }
    // 3. ID ends with query
    for (idx, t) in tasks.iter().enumerate() {
        if let Some(id) = t.get("id").and_then(|v| v.as_str()) {
            if id.to_lowercase().ends_with(&q) {
                return Some(idx);
            }
        }
    }
    // 4. Title contains query
    let mut title_matches = Vec::new();
    for (idx, t) in tasks.iter().enumerate() {
        if let Some(title) = t.get("title").and_then(|v| v.as_str()) {
            if title.to_lowercase().contains(&q) {
                title_matches.push(idx);
            }
        }
    }
    if title_matches.len() == 1 {
        return Some(title_matches[0]);
    }
    None
}

fn cmd_status(path: &Path) {
    let data = match read_workspace(path) {
        Ok(d) => d,
        Err(e) => {
            eprintln!("\x1b[31mError: {}\x1b[0m", e);
            exit(1);
        }
    };

    let ws_name = data.get("workspaceName").and_then(|v| v.as_str()).unwrap_or("Default");
    let saved_at = data.get("savedAt").and_then(|v| v.as_str()).unwrap_or("N/A");

    let empty_vec = Vec::new();
    let cores = data.get("state").and_then(|s| s.get("cores")).and_then(|c| c.as_array()).unwrap_or(&empty_vec);
    let tasks = data.get("state").and_then(|s| s.get("tasks")).and_then(|t| t.as_array()).unwrap_or(&empty_vec);

    let active_cores: Vec<&Value> = cores.iter().filter(|c| c.get("status").and_then(|s| s.as_str()) != Some("Completed")).collect();
    let focus_tasks: Vec<&Value> = tasks.iter().filter(|t| {
        let status = t.get("status").and_then(|s| s.as_str()).unwrap_or("");
        let phase = t.get("phase").and_then(|p| p.as_str()).unwrap_or("");
        (phase == "inner" || status == "In Progress") && status != "Completed" && status != "Archived"
    }).collect();

    let next_tasks: Vec<&Value> = tasks.iter().filter(|t| {
        let status = t.get("status").and_then(|s| s.as_str()).unwrap_or("");
        let phase = t.get("phase").and_then(|p| p.as_str()).unwrap_or("");
        phase == "middle" && status != "Completed" && status != "Archived" && !focus_tasks.contains(t)
    }).collect();

    let backlog_tasks: Vec<&Value> = tasks.iter().filter(|t| {
        let status = t.get("status").and_then(|s| s.as_str()).unwrap_or("");
        let phase = t.get("phase").and_then(|p| p.as_str()).unwrap_or("");
        (phase == "outer" || (phase.is_empty() && status == "Not Started")) && status != "Completed" && status != "Archived" && !focus_tasks.contains(t) && !next_tasks.contains(t)
    }).collect();

    let completed_count = tasks.iter().filter(|t| t.get("status").and_then(|s| s.as_str()) == Some("Completed")).count();

    println!("\n\x1b[1;96m🌌 APOGEE CELESTIAL ENGINE\x1b[0m \x1b[2m— Workspace: \"{}\"\x1b[0m", ws_name);
    println!("\x1b[2m📁 {} (Saved: {})\x1b[0m\n", path.display(), saved_at);

    // Cores
    println!("\x1b[1;93m🪐 ACTIVE CORES ({})\x1b[0m", active_cores.len());
    if active_cores.is_empty() {
        println!("  \x1b[2mNo active cores.\x1b[0m");
    } else {
        for c in &active_cores {
            let cid = c.get("id").and_then(|v| v.as_str()).unwrap_or("");
            let title = c.get("title").and_then(|v| v.as_str()).unwrap_or("Core");
            let cat = c.get("category").and_then(|v| v.as_str()).unwrap_or("General");
            let sat_count = tasks.iter().filter(|t| {
                t.get("coreIds").and_then(|v| v.as_array()).map_or(false, |arr| arr.iter().any(|val| val.as_str() == Some(cid)))
            }).count();
            println!("  \x1b[1m• {}\x1b[0m \x1b[2m[{}]\x1b[0m — {} satellites", title, cat, sat_count);
        }
    }
    println!();

    // Focus
    println!("\x1b[1;92m🎯 FOCUS ORBIT (Inner Ring) [{} Active WIP]\x1b[0m", focus_tasks.len());
    if focus_tasks.is_empty() {
        println!("  \x1b[2mNo satellites in Focus orbit.\x1b[0m");
    } else {
        for t in &focus_tasks {
            let id = t.get("id").and_then(|v| v.as_str()).unwrap_or("");
            let title = t.get("title").and_then(|v| v.as_str()).unwrap_or("");
            let status = t.get("status").and_then(|v| v.as_str()).unwrap_or("");
            println!("  \x1b[32m•\x1b[0m \x1b[1m[{}]\x1b[0m {} \x1b[2m(Status: {})\x1b[0m", id, title, status);
        }
    }
    println!();

    // Up Next
    println!("\x1b[1;36m⏳ UP NEXT (Middle Ring) [{} Staged]\x1b[0m", next_tasks.len());
    if next_tasks.is_empty() {
        println!("  \x1b[2mNo satellites staged in middle orbit.\x1b[0m");
    } else {
        for t in next_tasks.iter().take(5) {
            let id = t.get("id").and_then(|v| v.as_str()).unwrap_or("");
            let title = t.get("title").and_then(|v| v.as_str()).unwrap_or("");
            println!("  \x1b[36m•\x1b[0m \x1b[1m[{}]\x1b[0m {}", id, title);
        }
        if next_tasks.len() > 5 {
            println!("  \x1b[2m... and {} more staged satellites\x1b[0m", next_tasks.len() - 5);
        }
    }
    println!();

    // Backlog
    println!("\x1b[1;35m🛰️  BACKLOG (Outer Ring) [{} Satellites]\x1b[0m", backlog_tasks.len());
    if backlog_tasks.is_empty() {
        println!("  \x1b[2mBacklog orbit is clear.\x1b[0m");
    } else {
        for t in backlog_tasks.iter().take(5) {
            let id = t.get("id").and_then(|v| v.as_str()).unwrap_or("");
            let title = t.get("title").and_then(|v| v.as_str()).unwrap_or("");
            println!("  \x1b[35m•\x1b[0m \x1b[2m[{}]\x1b[0m {}", id, title);
        }
        if backlog_tasks.len() > 5 {
            println!("  \x1b[2m... and {} more satellites in cosmic reserve\x1b[0m", backlog_tasks.len() - 5);
        }
    }

    println!("\n\x1b[2m─────────────────────────────────────────────────────────────\x1b[0m");
    println!("\x1b[2mTotals: {} Satellites | {} Completed | {} Cores\x1b[0m\n", tasks.len(), completed_count, active_cores.len());
}

fn cmd_done(path: &Path, task_id_opt: Option<&str>) {
    let task_id = match task_id_opt {
        Some(id) if !id.trim().is_empty() => id.trim(),
        _ => {
            eprintln!("\x1b[31mError: Please specify a task ID (e.g. apogee done task-123)\x1b[0m");
            exit(1);
        }
    };

    let mut data = match read_workspace(path) {
        Ok(d) => d,
        Err(e) => {
            eprintln!("\x1b[31mError: {}\x1b[0m", e);
            exit(1);
        }
    };

    let tasks_val = match data.get_mut("state").and_then(|s| s.get_mut("tasks")).and_then(|t| t.as_array_mut()) {
        Some(arr) => arr,
        None => {
            eprintln!("\x1b[31mError: No tasks in workspace.\x1b[0m");
            exit(1);
        }
    };

    let task_idx = match find_task_index(tasks_val, task_id) {
        Some(idx) => idx,
        None => {
            eprintln!("\x1b[31mError: No task found matching '{}'\x1b[0m", task_id);
            exit(1);
        }
    };

    let now = iso_now();
    let task = &mut tasks_val[task_idx];
    task["status"] = Value::String("Completed".into());
    task["lastTouchedAt"] = Value::String(now.clone());

    if task.get("updates").and_then(|u| u.as_array()).is_none() {
        task["updates"] = Value::Array(Vec::new());
    }
    if let Some(updates) = task.get_mut("updates").and_then(|u| u.as_array_mut()) {
        let update_entry = serde_json::json!({
            "date": now,
            "text": "[CLI] Completed via apogee done"
        });
        updates.push(update_entry);
    }

    let id_str = task.get("id").and_then(|v| v.as_str()).unwrap_or(task_id).to_string();
    let title_str = task.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string();

    if let Err(e) = write_workspace(path, data) {
        eprintln!("\x1b[31mError saving workspace: {}\x1b[0m", e);
        exit(1);
    }

    println!("\n\x1b[1;92m✔ Marked [{}] \"{}\" as Completed!\x1b[0m", id_str, title_str);
    println!("\x1b[2m💾 Workspace updated: {}\x1b[0m\n", path.display());
}

fn cmd_focus(path: &Path, task_id_opt: Option<&str>) {
    let task_id = match task_id_opt {
        Some(id) if !id.trim().is_empty() => id.trim(),
        _ => {
            eprintln!("\x1b[31mError: Please specify a task ID (e.g. apogee focus task-123)\x1b[0m");
            exit(1);
        }
    };

    let mut data = match read_workspace(path) {
        Ok(d) => d,
        Err(e) => {
            eprintln!("\x1b[31mError: {}\x1b[0m", e);
            exit(1);
        }
    };

    let tasks_val = match data.get_mut("state").and_then(|s| s.get_mut("tasks")).and_then(|t| t.as_array_mut()) {
        Some(arr) => arr,
        None => {
            eprintln!("\x1b[31mError: No tasks in workspace.\x1b[0m");
            exit(1);
        }
    };

    let task_idx = match find_task_index(tasks_val, task_id) {
        Some(idx) => idx,
        None => {
            eprintln!("\x1b[31mError: No task found matching '{}'\x1b[0m", task_id);
            exit(1);
        }
    };

    let now = iso_now();
    let task = &mut tasks_val[task_idx];
    task["phase"] = Value::String("inner".into());
    let current_status = task.get("status").and_then(|s| s.as_str()).unwrap_or("");
    if current_status == "Not Started" || current_status == "Completed" {
        task["status"] = Value::String("In Progress".into());
    }
    task["lastTouchedAt"] = Value::String(now.clone());

    if task.get("updates").and_then(|u| u.as_array()).is_none() {
        task["updates"] = Value::Array(Vec::new());
    }
    if let Some(updates) = task.get_mut("updates").and_then(|u| u.as_array_mut()) {
        let update_entry = serde_json::json!({
            "date": now,
            "text": "[CLI] Promoted to Focus orbit via apogee focus"
        });
        updates.push(update_entry);
    }

    let id_str = task.get("id").and_then(|v| v.as_str()).unwrap_or(task_id).to_string();
    let title_str = task.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string();

    if let Err(e) = write_workspace(path, data) {
        eprintln!("\x1b[31mError saving workspace: {}\x1b[0m", e);
        exit(1);
    }

    println!("\n\x1b[1;92m✔ Promoted [{}] \"{}\" to Focus Orbit (inner)!\x1b[0m", id_str, title_str);
    println!("\x1b[2m💾 Workspace updated: {}\x1b[0m\n", path.display());
}

fn cmd_add(path: &Path, title_opt: Option<&str>, flags: &[&str]) {
    let title = match title_opt {
        Some(t) if !t.trim().is_empty() => t.trim(),
        _ => {
            eprintln!("\x1b[31mError: Please specify satellite title: apogee add \"New task title\"\x1b[0m");
            exit(1);
        }
    };

    let mut core_query = None;
    let mut orbit_choice = "inner";
    let mut desc = "";

    let mut i = 0;
    while i < flags.len() {
        if flags[i] == "--core" && i + 1 < flags.len() {
            core_query = Some(flags[i + 1]);
            i += 2;
        } else if flags[i] == "--orbit" && i + 1 < flags.len() {
            let o = flags[i + 1].to_lowercase();
            if o == "middle" || o == "next" {
                orbit_choice = "middle";
            } else if o == "outer" || o == "backlog" {
                orbit_choice = "outer";
            } else {
                orbit_choice = "inner";
            }
            i += 2;
        } else if flags[i] == "--desc" && i + 1 < flags.len() {
            desc = flags[i + 1];
            i += 2;
        } else {
            i += 1;
        }
    }

    let mut data = match read_workspace(path) {
        Ok(d) => d,
        Err(e) => {
            eprintln!("\x1b[31mError: {}\x1b[0m", e);
            exit(1);
        }
    };

    let empty_vec = Vec::new();
    let cores = data.get("state").and_then(|s| s.get("cores")).and_then(|c| c.as_array()).unwrap_or(&empty_vec);
    if cores.is_empty() {
        eprintln!("\x1b[31mError: Workspace has no cores. Create a core first in Apogee.\x1b[0m");
        exit(1);
    }

    let target_core = if let Some(query) = core_query {
        let q = query.to_lowercase();
        cores.iter().find(|c| {
            let id = c.get("id").and_then(|v| v.as_str()).unwrap_or("").to_lowercase();
            let ctitle = c.get("title").and_then(|v| v.as_str()).unwrap_or("").to_lowercase();
            id == q || ctitle.contains(&q)
        }).unwrap_or(&cores[0])
    } else {
        &cores[0]
    };

    let core_id = target_core.get("id").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let core_title = target_core.get("title").and_then(|v| v.as_str()).unwrap_or("Core").to_string();
    let core_cat = target_core.get("category").and_then(|v| v.as_str()).unwrap_or("General").to_string();
    let core_owner = target_core.get("owner").and_then(|v| v.as_str()).unwrap_or("").to_string();

    let now = iso_now();
    let epoch_millis = SystemTime::now().duration_since(SystemTime::UNIX_EPOCH).unwrap_or_default().as_millis();
    let new_id = format!("task-{}", epoch_millis);

    let status_str = if orbit_choice == "inner" { "In Progress" } else { "Not Started" };

    let new_task = serde_json::json!({
        "id": new_id,
        "title": title,
        "category": core_cat,
        "desc": desc,
        "phase": orbit_choice,
        "type": "Task",
        "coreIds": [core_id],
        "dependsOn": [],
        "tags": [],
        "status": status_str,
        "owner": core_owner,
        "stakeholder": "",
        "createdAt": now,
        "lastTouchedAt": now,
        "archivedAt": null,
        "endDate": "",
        "reviewDate": "",
        "updates": [
            {
                "date": now,
                "text": format!("[CLI] Spawned via apogee add into {} orbit", orbit_choice)
            }
        ],
        "moons": []
    });

    if let Some(tasks_arr) = data.get_mut("state").and_then(|s| s.get_mut("tasks")).and_then(|t| t.as_array_mut()) {
        tasks_arr.push(new_task);
    }

    if let Err(e) = write_workspace(path, data) {
        eprintln!("\x1b[31mError saving workspace: {}\x1b[0m", e);
        exit(1);
    }

    let orbit_name = if orbit_choice == "inner" { "Focus (inner)" } else if orbit_choice == "middle" { "Up Next (middle)" } else { "Backlog (outer)" };
    println!("\n\x1b[1;92m✔ Launched satellite [{}] \"{}\" into {} orbit!\x1b[0m", new_id, title, orbit_name);
    println!("\x1b[2m🪐 Core: {} | Status: {}\x1b[0m", core_title, status_str);
    println!("\x1b[2m💾 Workspace updated: {}\x1b[0m\n", path.display());
}

fn cmd_hook_install(git_dir_opt: Option<&str>) {
    let git_dir = git_dir_opt.map(PathBuf::from).unwrap_or_else(|| PathBuf::from(".git"));
    if !git_dir.exists() {
        eprintln!("\x1b[31mError: No .git directory found at {}.\x1b[0m", git_dir.display());
        eprintln!("\x1b[2mRun this command from the root of a git repository.\x1b[0m");
        exit(1);
    }

    let hooks_dir = git_dir.join("hooks");
    let _ = fs::create_dir_all(&hooks_dir);
    let hook_file = hooks_dir.join("commit-msg");

    let script = r#"#!/bin/sh
# Apogee Git Commit Hook
# Parses commit messages for [apogee:close:<id>], [apogee:focus:<id>], or "fixes #<id>"

COMMIT_MSG_FILE="$1"
if command -v apogee >/dev/null 2>&1; then
    apogee hook parse "$COMMIT_MSG_FILE"
elif [ -f "$HOME/.local/bin/apogee" ]; then
    "$HOME/.local/bin/apogee" hook parse "$COMMIT_MSG_FILE"
fi
"#;

    if let Err(e) = fs::write(&hook_file, script) {
        eprintln!("\x1b[31mFailed to write hook file: {}\x1b[0m", e);
        exit(1);
    }

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&hook_file, fs::Permissions::from_mode(0o755));
    }

    println!("\n\x1b[1;92m✔ Apogee commit hook successfully installed!\x1b[0m");
    println!("\x1b[2mFile: {}\x1b[0m\n", hook_file.display());
    println!("\x1b[1mSupported commit patterns:\x1b[0m");
    println!("  • \x1b[32m[apogee:close:T-12]\x1b[0m or \x1b[32m[apogee:done:T-12]\x1b[0m — Closes task T-12");
    println!("  • \x1b[32m[apogee:focus:T-12]\x1b[0m — Moves task T-12 to Focus orbit");
    println!("  • \x1b[32mfixes #T-12\x1b[0m or \x1b[32mcloses #T-12\x1b[0m — Standard Linear/GitHub syntax\n");
}

fn cmd_hook_parse(path: &Path, msg_or_file: &str) {
    if msg_or_file.trim().is_empty() {
        exit(0);
    }

    let text = if Path::new(msg_or_file).exists() {
        fs::read_to_string(msg_or_file).unwrap_or_else(|_| msg_or_file.to_string())
    } else {
        msg_or_file.to_string()
    };

    let mut data = match read_workspace(path) {
        Ok(d) => d,
        Err(_) => exit(0),
    };

    let mut modified = false;

    // Pattern 1: [apogee:close:<id>] or [apogee:done:<id>] or [apogee:resolve:<id>]
    let mut search_str = text.as_str();
    while let Some(start) = search_str.find("[apogee:") {
        let after = &search_str[start + 8..];
        if let Some(end) = after.find(']') {
            let directive = &after[..end];
            if let Some(colon) = directive.find(':') {
                let action = &directive[..colon];
                let tid = &directive[colon + 1..];
                if action == "close" || action == "done" || action == "resolve" {
                    if let Some(tasks_arr) = data.get_mut("state").and_then(|s| s.get_mut("tasks")).and_then(|t| t.as_array_mut()) {
                        if let Some(idx) = find_task_index(tasks_arr, tid) {
                            let task = &mut tasks_arr[idx];
                            task["status"] = Value::String("Completed".into());
                            let now = iso_now();
                            task["lastTouchedAt"] = Value::String(now.clone());
                            if let Some(updates) = task.get_mut("updates").and_then(|u| u.as_array_mut()) {
                                updates.push(serde_json::json!({
                                    "date": now,
                                    "text": "[Git Hook] Closed via commit"
                                }));
                            }
                            let title = task.get("title").and_then(|v| v.as_str()).unwrap_or("");
                            let id = task.get("id").and_then(|v| v.as_str()).unwrap_or(tid);
                            println!("\x1b[1;92m✔ [Apogee Git Hook] Marked [{}] \"{}\" as Completed!\x1b[0m", id, title);
                            modified = true;
                        }
                    }
                } else if action == "focus" {
                    if let Some(tasks_arr) = data.get_mut("state").and_then(|s| s.get_mut("tasks")).and_then(|t| t.as_array_mut()) {
                        if let Some(idx) = find_task_index(tasks_arr, tid) {
                            let task = &mut tasks_arr[idx];
                            task["phase"] = Value::String("inner".into());
                            task["status"] = Value::String("In Progress".into());
                            let now = iso_now();
                            task["lastTouchedAt"] = Value::String(now.clone());
                            if let Some(updates) = task.get_mut("updates").and_then(|u| u.as_array_mut()) {
                                updates.push(serde_json::json!({
                                    "date": now,
                                    "text": "[Git Hook] Promoted to Focus orbit via commit"
                                }));
                            }
                            let title = task.get("title").and_then(|v| v.as_str()).unwrap_or("");
                            let id = task.get("id").and_then(|v| v.as_str()).unwrap_or(tid);
                            println!("\x1b[1;92m✔ [Apogee Git Hook] Promoted [{}] \"{}\" to Focus orbit!\x1b[0m", id, title);
                            modified = true;
                        }
                    }
                }
            }
            search_str = &after[end + 1..];
        } else {
            break;
        }
    }

    // Pattern 2: fixes #123, closes #123, resolves #123
    let words: Vec<&str> = text.split_whitespace().collect();
    for window in words.windows(2) {
        let trigger = window[0].to_lowercase();
        if trigger == "fixes" || trigger == "closes" || trigger == "resolves" || trigger == "fix" || trigger == "close" {
            let tid = window[1].trim_start_matches('#').trim_matches(|c: char| !c.is_alphanumeric() && c != '-' && c != '_');
            if !tid.is_empty() {
                if let Some(tasks_arr) = data.get_mut("state").and_then(|s| s.get_mut("tasks")).and_then(|t| t.as_array_mut()) {
                    if let Some(idx) = find_task_index(tasks_arr, tid) {
                        let task = &mut tasks_arr[idx];
                        if task.get("status").and_then(|s| s.as_str()) != Some("Completed") {
                            task["status"] = Value::String("Completed".into());
                            let now = iso_now();
                            task["lastTouchedAt"] = Value::String(now.clone());
                            if let Some(updates) = task.get_mut("updates").and_then(|u| u.as_array_mut()) {
                                updates.push(serde_json::json!({
                                    "date": now,
                                    "text": "[Git Hook] Closed via commit"
                                }));
                            }
                            let title = task.get("title").and_then(|v| v.as_str()).unwrap_or("");
                            let id = task.get("id").and_then(|v| v.as_str()).unwrap_or(tid);
                            println!("\x1b[1;92m✔ [Apogee Git Hook] Marked [{}] \"{}\" as Completed!\x1b[0m", id, title);
                            modified = true;
                        }
                    }
                }
            }
        }
    }

    if modified {
        let _ = write_workspace(path, data);
    }
}

fn print_help() {
    println!(r#"
[1;96mApogee Celestial CLI Companion[0m
[2mOrchestrate your orbital sprints directly from the terminal & git commits.[0m

[1mUSAGE:[0m
  apogee [command] [options]

[1mCOMMANDS:[0m
  [32mstatus[0m                       Display active Focus orbit, Cores, Up Next, and Blockers
  [32mdone <id>[0m                    Mark a satellite as Completed (aliases: close, finish)
  [32mfocus <id>[0m                   Promote a satellite to the Focus orbit (inner ring)
  [32madd "<title>" [flags][0m        Launch a new satellite into orbit
  [32mhook install[0m                 Install git commit-msg hook into current repository
  [32mhook parse <msg|file>[0m        Process commit message for task directives
  [32mhelp[0m                         Display this help manual

[1mADD FLAGS:[0m
  --core <name|id>             Assign to specific core (defaults to active core)
  --orbit <focus|next|backlog> Orbit ring placement (default: focus)
  --desc "<description>"       Satellite specification or details

[1mGLOBAL OPTIONS:[0m
  -f, --file <path>            Explicit path to .apogee workspace file
  -h, --help                   Show help
  -V, --version                Show version

[1mEXAMPLES:[0m
  apogee status
  apogee done task-1788602187670
  apogee focus task-1788602187670
  apogee add "Refactor auth middleware" --core "Destiny Game" --orbit focus
  apogee hook install
  git commit -m "feat(auth): renew tokens [apogee:close:task-123]"
"#);
}
