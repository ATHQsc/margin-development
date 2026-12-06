use crate::library::{name, scoped, space, Result};
use rusqlite::Connection;
use serde_json::{json, Value};
use std::{
    fs,
    os::windows::fs::MetadataExt,
    path::{Path, PathBuf},
};
fn nested(c: &Connection, path: &Path) -> Result<bool> {
    Ok(c.prepare(
        "SELECT 1 FROM spaces WHERE root=(SELECT value FROM settings WHERE key='workspaceFolderId') AND fid=?",
    )?
    .exists([format!("{:?}", file_id::get_file_id(path)?)])?)
}
fn walk(c: &Connection, root: &Path, dir: &Path, out: &mut Vec<Value>) -> Result<()> {
    for f in fs::read_dir(dir)? {
        let p = f?.path();
        let m = fs::symlink_metadata(&p)?;
        if m.is_dir() && m.file_attributes() & 0x400 == 0 && !nested(c, &p)? {
            let rel = p.strip_prefix(root)?.to_string_lossy();
            out.push(json!({"path":rel,"id":format!("{:?}",file_id::get_file_id(&p)?)}));
            walk(c, root, &p, out)?;
        }
    }
    Ok(())
}
fn directory(c: &Connection, root: &Path, relative: &str) -> Result<PathBuf> {
    let rel = Path::new(relative);
    if !rel
        .components()
        .all(|c| matches!(c, std::path::Component::Normal(_)))
    {
        return Err("error.folder".into());
    }
    let path = scoped(root, &root.join(rel))?;
    for ancestor in path.ancestors().take_while(|p| *p != root) {
        if nested(c, ancestor)? {
            return Err("error.scope".into());
        }
    }
    if !path.is_dir() {
        return Err("error.folderUnavailable".into());
    }
    Ok(path)
}
pub fn manage(c: &Connection, s: &str, v: &Value) -> Result<Value> {
    let root = space(c, s)?;
    let mut result = vec![];
    let action = v["operation"].as_str().unwrap_or("list");
    if action != "list" {
        let from = directory(c, &root, v["path"].as_str().unwrap_or(""))?;
        match action {
            "new" => fs::create_dir(from.join(name(v["name"].as_str().unwrap_or(""))?))?,
            "rename" | "move" => {
                if from == root {
                    return Err("error.subfolder".into());
                }
                let dest = if action == "move" {
                    directory(c, &root, v["destination"].as_str().unwrap_or(""))?
                        .join(from.file_name().unwrap())
                } else {
                    from.with_file_name(name(v["name"].as_str().unwrap_or(""))?)
                };
                if dest.exists() || dest.starts_with(&from) {
                    return Err("error.destination".into());
                }
                fs::rename(from, dest)?;
            }
            "delete" => {
                if from == root || v["confirm"] != true {
                    return Err("error.removeFolder".into());
                }
                fs::remove_dir(from)?;
            }
            _ => return Err("error.operation".into()),
        }
    }
    walk(c, &root, &root, &mut result)?;
    result.sort_by(|a, b| a["path"].as_str().cmp(&b["path"].as_str()));
    Ok(json!(result))
}
