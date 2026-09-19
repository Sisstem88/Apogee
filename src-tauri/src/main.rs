// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod cli;

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() > 1 && cli::is_cli_subcommand(&args[1..]) {
        cli::run(&args[1..]);
        return;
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
