#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod backups;
mod commands;
mod folders;
mod library;
mod watch;
use serde_json::Value;
use std::path::PathBuf;
use tauri::Manager;
#[tauri::command]
async fn action(db: tauri::State<'_, PathBuf>, op: String, args: Value) -> Result<Value, String> {
    let path = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let mut c = library::open(&path).map_err(|e| e.to_string())?;
        commands::dispatch(&mut c, &op, args).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
async fn read_source(
    db: tauri::State<'_, PathBuf>,
    doc: String,
) -> Result<tauri::ipc::Response, String> {
    let path = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let c = library::open(&path).map_err(|e| e.to_string())?;
        library::bytes(&c, &doc)
            .map(tauri::ipc::Response::new)
            .map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
fn changed(
    db: tauri::State<'_, PathBuf>,
    watch: tauri::State<'_, watch::Monitor>,
) -> Result<bool, String> {
    let c = library::open(&db).map_err(|e| e.to_string())?;
    let root = library::root(&c).map_err(|e| e.to_string())?;
    watch.changed(&root)
}
fn main() {
    tauri::Builder::default()
        .manage(watch::Monitor::default())
        .setup(|app| {
            let dir = app.path().app_local_data_dir()?;
            #[cfg(debug_assertions)]
            let dir = std::env::var_os("MARGIN_TEST_PROFILE")
                .map(PathBuf::from)
                .unwrap_or_else(|| dir.with_file_name("MarginDevelopment.Dev"));
            std::fs::create_dir_all(&dir)?;
            let path = dir.join("library.sqlite");
            let mut db = library::open(&path).map_err(std::io::Error::other)?;
            library::migrate(&mut db).map_err(std::io::Error::other)?;
            #[cfg(debug_assertions)]
            if std::env::var_os("MARGIN_TEST_PROFILE").is_some() && library::root(&db).is_err() {
                let fixture = dir.join("Academic");
                std::fs::create_dir_all(&fixture)?;
                library::initialize(&mut { db }, &fixture).map_err(std::io::Error::other)?;
            }
            let backup_path = path.clone();
            std::thread::spawn(move || {
                if let Ok(c) = library::open(&backup_path) {
                    if library::root(&c).is_ok() {
                        if let Err(e) = backups::daily(&c) {
                            eprintln!("Backup: {e}")
                        }
                    }
                }
            });
            app.manage(path);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![action, read_source, changed])
        .run(tauri::generate_context!())
        .expect("Margin");
}

#[cfg(test)]
mod checks;
