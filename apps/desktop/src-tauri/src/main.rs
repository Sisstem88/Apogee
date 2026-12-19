// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod cli;

fn is_file_open_arg(args: &[String]) -> bool {
    args.iter().any(|a| {
        let lower = a.to_ascii_lowercase();
        (lower.ends_with(".apogee") || lower.ends_with(".json")) && !a.starts_with('-')
    })
}

fn is_webview_or_launcher_flag(arg: &str) -> bool {
    arg.starts_with("--") || arg.starts_with("-psn_")
}

fn should_launch_gui(args: &[String]) -> bool {
    args.len() <= 1
        || is_file_open_arg(&args[1..])
        || args[1..].iter().all(|a| is_webview_or_launcher_flag(a))
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() > 1 && cli::is_cli_subcommand(&args[1..]) {
        #[cfg(target_os = "windows")]
        unsafe {
            #[link(name = "kernel32")]
            extern "system" {
                fn AttachConsole(dwProcessId: u32) -> i32;
            }
            AttachConsole(0xFFFFFFFF); // ATTACH_PARENT_PROCESS
        }
        cli::run(&args[1..]);
        return;
    }
    if !should_launch_gui(&args) {
        eprintln!("Unknown command or option: \"{}\". Run \"apogee --help\" for usage.", args[1]);
        std::process::exit(1);
    }

    #[cfg(target_os = "linux")]
    {
        // Workaround for upstream Mesa 26.2.2 Gallium/radeonsi pb_cache exit crash in WebKitWebProcess
        if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
            std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
        }
    }
    app_lib::run();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_should_launch_gui_allows_webview_flags_and_files() {
        assert!(should_launch_gui(&["apogee".to_string()]));
        assert!(should_launch_gui(&["apogee".to_string(), "workspace.apogee".to_string()]));
        assert!(should_launch_gui(&["apogee".to_string(), "--ozone-platform=wayland".to_string()]));
        assert!(should_launch_gui(&["apogee".to_string(), "--inspect".to_string()]));
        assert!(should_launch_gui(&["apogee".to_string(), "-psn_0_12345".to_string()]));
        assert!(!should_launch_gui(&["apogee".to_string(), "unknowncmd".to_string()]));
    }
}
