#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod backups;
mod commands;
mod folders;
mod library;
mod watch;
use serde_json::Value;
use std::path::PathBuf;
use tauri::Manager;
fn user_error(error: Box<dyn std::error::Error + Send + Sync>) -> String {
    if let Some(io) = error.downcast_ref::<std::io::Error>() {
        match io.kind() {
            std::io::ErrorKind::NotFound => return "error.pathUnavailable".into(),
            std::io::ErrorKind::PermissionDenied => return "error.accessDenied".into(),
            _ => {}
        }
    }
    error.to_string()
}
fn select_workspace(
    db: &mut rusqlite::Connection,
    window: &tauri::Window,
    create: bool,
    args: &Value,
) -> library::Result<Value> {
    let title = match (
        create,
        library::preference(db, "language", "en-US")?.as_str(),
    ) {
        (true, "ro-RO") => "Alege unde salvezi spațiul de lucru",
        (true, _) => "Choose where to save your workspace",
        (false, "ro-RO") => "Deschide dosarul unui spațiu de lucru",
        (false, _) => "Open an existing workspace folder",
    };
    let name = if create {
        Some(library::name(args["name"].as_str().ok_or("error.name")?)?)
    } else {
        None
    };
    let Some(folder) = rfd::FileDialog::new()
        .set_title(title)
        .set_parent(window)
        .pick_folder()
    else {
        return Ok(Value::Bool(false));
    };
    if let Some(name) = name {
        library::create_workspace(db, &folder, name)?;
    } else {
        library::initialize(db, &folder)?;
    }
    Ok(Value::Bool(true))
}

#[tauri::command]
async fn action(
    window: tauri::Window,
    db: tauri::State<'_, PathBuf>,
    op: String,
    args: Value,
) -> Result<Value, String> {
    let path = db.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let mut c = library::open(&path).map_err(|e| e.to_string())?;
        match op.as_str() {
            "newWorkspace" | "choose" => {
                select_workspace(&mut c, &window, op == "newWorkspace", &args)
            }
            _ => commands::dispatch(&mut c, &op, args),
        }
        .map_err(user_error)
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
            .map_err(user_error)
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
#[tauri::command]
fn appearance_surface(
    window: tauri::WebviewWindow,
    rgb: [u8; 3],
    dark: bool,
    system: bool,
    reveal: bool,
) -> Result<(), String> {
    let color = tauri::window::Color(rgb[0], rgb[1], rgb[2], 255);
    let background = window.set_background_color(Some(color));
    let frame = window.set_theme(if system {
        None
    } else if dark {
        Some(tauri::Theme::Dark)
    } else {
        Some(tauri::Theme::Light)
    });
    if reveal {
        window.show().map_err(|e| e.to_string())?;
    }
    background.and(frame).map_err(|e| e.to_string())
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
        .invoke_handler(tauri::generate_handler![
            action,
            read_source,
            changed,
            appearance_surface
        ])
        .run(tauri::generate_context!())
        .expect("Margin");
}

#[cfg(test)]
mod checks;
