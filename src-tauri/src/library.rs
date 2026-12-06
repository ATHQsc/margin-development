use rusqlite::{params, Connection, OptionalExtension, Params};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    fs,
    os::windows::fs::MetadataExt,
    path::{Path, PathBuf},
};
use uuid::Uuid;
pub type Result<T> = std::result::Result<T, Box<dyn std::error::Error + Send + Sync>>;
pub fn id() -> String {
    Uuid::new_v4().to_string()
}
pub fn open(path: &Path) -> Result<Connection> {
    let c = Connection::open(path)?;
    c.busy_timeout(std::time::Duration::from_secs(8))?;
    c.execute_batch("PRAGMA foreign_keys=ON")?;
    Ok(c)
}
pub struct WorkspaceRoot {
    pub path: PathBuf,
    pub identity: String,
}
fn selected_root(c: &Connection) -> Result<Option<WorkspaceRoot>> {
    let saved: Option<(String,String)> = c.query_row("SELECT r.value,f.value FROM settings r,settings f WHERE r.key='root' AND f.key='workspaceFolderId'",[],|r|Ok((r.get(0)?,r.get(1)?))).optional()?;
    Ok(saved.and_then(|(p, identity)| {
        let path = PathBuf::from(p);
        (path.is_dir()
            && fid(&path).ok().as_ref() == Some(&identity)
            && fs::read_dir(&path).is_ok())
        .then_some(WorkspaceRoot { path, identity })
    }))
}
pub fn workspace(c: &Connection) -> Result<WorkspaceRoot> {
    selected_root(c)?.ok_or_else(|| "error.chooseWorkspace".into())
}
pub fn root(c: &Connection) -> Result<PathBuf> {
    Ok(workspace(c)?.path)
}
fn fid(path: &Path) -> Result<String> {
    Ok(format!("{:?}", file_id::get_file_id(path)?))
}
pub fn scoped(root: &Path, path: &Path) -> Result<PathBuf> {
    let p = path.canonicalize()?;
    if !p.starts_with(root) {
        return Err("error.scope".into());
    }
    Ok(p)
}
fn safe_dir(root: &Path, path: &Path) -> Result<()> {
    if !path.exists() {
        fs::create_dir(path)?;
    }
    let meta = fs::symlink_metadata(path)?;
    if !meta.is_dir() || meta.file_attributes() & 0x400 != 0 {
        return Err("error.invalidFolder".into());
    }
    scoped(root, path)?;
    Ok(())
}
pub fn name(s: &str) -> Result<&str> {
    let v = s.trim();
    let base = v
        .split('.')
        .next()
        .unwrap_or("")
        .trim_end()
        .to_ascii_uppercase();
    if v.is_empty()
        || s != v
        || v.encode_utf16().count() > 160
        || v.ends_with('.')
        || v.contains(['<', '>', ':', '"', '/', '\\', '|', '?', '*'])
        || v.chars().any(char::is_control)
        || matches!(
            base.as_str(),
            "CON"
                | "PRN"
                | "NUL"
                | "AUX"
                | "CONIN$"
                | "CONOUT$"
                | "COM¹"
                | "COM²"
                | "COM³"
                | "LPT¹"
                | "LPT²"
                | "LPT³"
        )
        || ((base.starts_with("COM") || base.starts_with("LPT"))
            && base.len() == 4
            && base.as_bytes()[3].is_ascii_digit())
    {
        return Err("error.name".into());
    }
    Ok(v)
}
pub fn migrate(c: &mut Connection) -> Result<()> {
    let version: u32 = c.query_row("PRAGMA user_version", [], |r| r.get(0))?;
    if version > 2 {
        return Err("error.version".into());
    }
    if version == 2 {
        return Ok(());
    }
    c.execute_batch("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON")?;
    let tx = c.transaction()?;
    tx.execute_batch(include_str!("schema.sql"))?;
    tx.execute(
        "INSERT OR IGNORE INTO settings VALUES('language',?)",
        [if version == 1 { "ro-RO" } else { "en-US" }],
    )?;
    tx.execute_batch("PRAGMA user_version=2")?;
    tx.commit()?;
    Ok(())
}
pub fn preference(c: &Connection, key: &str, fallback: &str) -> Result<String> {
    Ok(
        c.query_row("SELECT value FROM settings WHERE key=?", [key], |r| {
            r.get(0)
        })
        .optional()?
        .unwrap_or_else(|| fallback.to_owned()),
    )
}
const EN: [&str; 6] = [
    "Library",
    "Materials",
    "Context",
    "Curriculum",
    "Planner",
    "Conversations",
];
const RO: [&str; 6] = [
    "Bibliotecă",
    "Materiale",
    "Context",
    "Programă",
    "Planificare",
    "Conversații",
];
pub fn create_workspace(c: &mut Connection, parent: &Path, label: &str) -> Result<()> {
    let path = parent.canonicalize()?.join(name(label)?);
    select_workspace(c, &path, true)
}
pub fn initialize(c: &mut Connection, path: &Path) -> Result<()> {
    select_workspace(c, &path.canonicalize()?, false)
}
fn select_workspace(c: &mut Connection, path: &Path, create: bool) -> Result<()> {
    let tx = c.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
    tx.execute(
        "INSERT OR IGNORE INTO settings SELECT 'workspaceRoot:'||f.value,r.value FROM settings f,settings r
         WHERE f.key='workspaceFolderId' AND r.key='root'",
        [],
    )?;
    {
        let mut query = tx.prepare(
            "SELECT substr(key,length('workspaceRoot:')+1),value FROM settings WHERE key GLOB 'workspaceRoot:*'",
        )?;
        let known_roots =
            query.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?;
        for known in known_roots {
            let (identity, prior) = known?;
            let prior = Path::new(&prior);
            if prior != path
                && (path.starts_with(prior) || prior.starts_with(path))
                && fid(prior).ok().as_ref() == Some(&identity)
            {
                return Err("error.workspaceOverlap".into());
            }
        }
    }
    if create {
        match fs::create_dir(path) {
            Ok(()) => {}
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => {
                return Err("error.conflict".into())
            }
            Err(e) => return Err(e.into()),
        }
    }
    fs::read_dir(path)?;
    let identity = fid(path)?;
    let history_key = format!("workspaceRoot:{identity}");
    let previous = preference(&tx, &history_key, "")?;
    if !previous.is_empty() && Path::new(&previous) != path {
        // Only this physical directory owns these rows. Keep document IDs (and the
        // citations and project memory that reference them) when its location changes.
        let current = path.to_string_lossy();
        tx.execute(
            "UPDATE docs SET path=?1||substr(path,length(?2)+1)
             WHERE space IN (SELECT id FROM spaces WHERE root=?3)
             AND substr(path,1,length(?2)+1)=?2||char(92)",
            params![current, previous, identity],
        )?;
        tx.execute(
            "UPDATE spaces SET path=?1||substr(path,length(?2)+1)
             WHERE root=?3 AND substr(path,1,length(?2)+1)=?2||char(92)",
            params![current, previous, identity],
        )?;
    }
    tx.execute(
        "INSERT OR REPLACE INTO settings VALUES('root',?1),('workspaceFolderId',?2),('workspaceRoot:'||?2,?1)",
        params![path.to_string_lossy(), identity],
    )?;
    tx.commit()?;
    Ok(())
}
pub fn starters(c: &Connection, dir: &Path, workspace: &str) -> Result<()> {
    let folders = if preference(c, "language", "en-US")? == "ro-RO" {
        RO
    } else {
        EN
    };
    for (role, label) in [
        "library",
        "generated",
        "context",
        "curriculum",
        "planner",
        "conversations",
    ]
    .iter()
    .zip(folders)
    {
        if exists(
            c,
            "SELECT 1 FROM folder_roles WHERE space=? AND role=?",
            [workspace, *role],
        )? {
            continue;
        }
        let mut p = dir.join(label);
        let mut suffix = 2;
        while let Ok(meta) = fs::symlink_metadata(&p) {
            if meta.is_dir() && meta.file_attributes() & 0x400 == 0 {
                break;
            }
            p = dir.join(format!("{label} ({suffix})"));
            suffix += 1;
        }
        safe_dir(dir, &p)?;
        c.execute(
            "INSERT INTO folder_roles(space,role,fid) VALUES(?,?,?)",
            params![workspace, role, fid(&p)?],
        )?;
    }
    Ok(())
}
pub fn generated(c: &Connection, workspace: &str, dir: &Path) -> Result<PathBuf> {
    let identity: Option<String> = c
        .query_row(
            "SELECT fid FROM folder_roles WHERE space=? AND role='generated'",
            [workspace],
            |r| r.get(0),
        )
        .optional()?;
    if let Some(identity) = identity {
        for entry in crate::folders::manage(c, workspace, &json!({}))?
            .as_array()
            .into_iter()
            .flatten()
        {
            if entry["id"] == identity {
                return scoped(dir, &dir.join(entry["path"].as_str().ok_or("error.path")?));
            }
        }
        return Err("error.generated".into());
    }
    // Existing v1 libraries always exported to this directory.
    let p = dir.join("Materiale generate");
    safe_dir(dir, &p)?;
    c.execute(
        "INSERT INTO folder_roles VALUES(?,?,?)",
        params![workspace, "generated", fid(&p)?],
    )?;
    Ok(p)
}
pub fn register(c: &Connection, root: &WorkspaceRoot, path: &Path) -> Result<String> {
    let identity = fid(path)?;
    let label = path.file_name().unwrap().to_string_lossy();
    // v1/v2 groups used absolute root paths. Adopt a project only after finding
    // its actual directory ID in the explicitly selected workspace.
    c.execute(
        "UPDATE OR IGNORE spaces SET root=? WHERE root=? AND fid=?",
        params![root.identity, root.path.to_string_lossy(), identity],
    )?;
    c.execute("INSERT INTO spaces(id,root,fid,path,name,pos) VALUES(?1,?2,?3,?4,?5,(SELECT coalesce(max(pos),0)+1 FROM spaces)) ON CONFLICT(root,fid) DO UPDATE SET path=excluded.path,name=excluded.name",params![id(),root.identity,identity,path.to_string_lossy(),label])?;
    let workspace: String = c.query_row(
        "SELECT id FROM spaces WHERE root=? AND fid=?",
        params![root.identity, identity],
        |r| r.get(0),
    )?;
    Ok(workspace)
}
pub fn space(c: &Connection, id: &str) -> Result<PathBuf> {
    let base = workspace(c)?;
    let (path, identity): (String, String) = c.query_row(
        "SELECT path,fid FROM spaces WHERE root=? AND id=? AND removed=0",
        params![base.identity, id],
        |r| Ok((r.get(0)?, r.get(1)?)),
    )?;
    let p = scoped(&base.path, Path::new(&path))?;
    if fid(&p)? != identity {
        return Err("error.moved".into());
    }
    Ok(p)
}
pub fn scan(c: &mut Connection) -> Result<()> {
    let token = id();
    let tx = c.transaction()?;
    let base = workspace(&tx)?;
    for item in fs::read_dir(&base.path)? {
        let p = item?.path();
        let m = fs::symlink_metadata(&p)?;
        if !m.is_dir() || m.file_attributes() & 0x400 != 0 {
            continue;
        }
        let s = register(&tx, &base, &p)?;
        if exists(
            &tx,
            "SELECT 1 FROM spaces WHERE id=? AND (archived OR removed)",
            [&s],
        )? {
            continue;
        }
        scan_dir(&tx, &base, &p, &s, &token)?;
    }
    tx.execute("UPDATE docs SET state='missing' WHERE seen<>? AND space IN(SELECT id FROM spaces WHERE root=? AND archived=0 AND removed=0)",params![token,base.identity])?;
    tx.commit()?;
    Ok(())
}
fn scan_dir(c: &Connection, base: &WorkspaceRoot, dir: &Path, s: &str, token: &str) -> Result<()> {
    for item in fs::read_dir(dir)? {
        let path = item?.path();
        let m = fs::symlink_metadata(&path)?;
        if m.file_attributes() & 0x400 != 0 {
            continue;
        }
        if m.is_dir() {
            let child = fid(&path)?;
            if exists(
                c,
                "SELECT 1 FROM spaces WHERE root IN (?,?) AND fid=?",
                params![base.identity, base.path.to_string_lossy(), child],
            )? {
                let nested = register(c, base, &path)?;
                if !exists(
                    c,
                    "SELECT 1 FROM spaces WHERE id=? AND (archived OR removed)",
                    [&nested],
                )? {
                    scan_dir(c, base, &path, &nested, token)?;
                }
            } else {
                scan_dir(c, base, &path, s, token)?;
            }
            continue;
        }
        let ext = path
            .extension()
            .unwrap_or_default()
            .to_string_lossy()
            .to_ascii_lowercase();
        if !matches!(
            ext.as_str(),
            "docx" | "pdf" | "txt" | "md" | "png" | "jpg" | "jpeg" | "webp"
        ) {
            continue;
        }
        let stamp = format!("{}-{}", m.len(), m.last_write_time());
        let identity = fid(&path)?;
        // An Explorer move across workspaces retains the same physical file identity.
        let prior:Option<(String,String)>=c.query_row("SELECT id,path FROM docs WHERE fid=? AND space<>? AND space IN(SELECT id FROM spaces WHERE root=(SELECT root FROM spaces WHERE id=?)) LIMIT 1",params![identity,s,s],|r|Ok((r.get(0)?,r.get(1)?))).optional()?;
        if let Some((old, old_path)) = prior {
            if !Path::new(&old_path).try_exists()?
                && !exists(
                    c,
                    "SELECT 1 FROM docs WHERE space=? AND fid=?",
                    params![s, identity],
                )?
            {
                c.execute("UPDATE docs SET space=? WHERE id=?", params![s, old])?;
            }
        }
        c.execute("INSERT INTO docs(id,space,fid,path,stamp,seen) VALUES(?,?,?,?,?,?) ON CONFLICT(space,fid) DO UPDATE SET path=excluded.path,seen=excluded.seen,state=CASE WHEN docs.stamp<>excluded.stamp OR docs.state='missing' THEN 'pending' ELSE docs.state END,stamp=excluded.stamp",params![id(),s,identity,path.to_string_lossy(),stamp,token])?;
    }
    Ok(())
}
pub fn doc(c: &Connection, doc: &str) -> Result<(String, PathBuf)> {
    let (s, p): (String, String) = c.query_row(
        "SELECT space,path FROM docs WHERE id=? AND state<>'missing'",
        [doc],
        |r| Ok((r.get(0)?, r.get(1)?)),
    )?;
    Ok((s.clone(), scoped(&space(c, &s)?, Path::new(&p))?))
}
pub fn bytes(c: &Connection, doc_id: &str) -> Result<Vec<u8>> {
    let (workspace_id, p) = doc(c, doc_id)?;
    use std::os::windows::fs::OpenOptionsExt;
    // FILE_SHARE_READ delays ingestion while another process still has write access.
    let f = fs::OpenOptions::new()
        .read(true)
        .share_mode(1)
        .open(p)
        .map_err(|e| {
            if e.raw_os_error() == Some(32) {
                std::io::Error::other("error.copying")
            } else {
                e
            }
        })?;
    use std::os::windows::{ffi::OsStringExt, io::AsRawHandle};
    use windows_sys::Win32::Storage::FileSystem::GetFinalPathNameByHandleW;
    let mut buffer = vec![0u16; 32768];
    // Validate the opened handle before reading so a renamed parent cannot redirect the read.
    let count = unsafe {
        GetFinalPathNameByHandleW(
            f.as_raw_handle(),
            buffer.as_mut_ptr(),
            buffer.len() as u32,
            0,
        )
    } as usize;
    if count == 0 || count >= buffer.len() {
        return Err("error.verify".into());
    }
    let actual = PathBuf::from(std::ffi::OsString::from_wide(&buffer[..count]));
    if !actual.starts_with(space(c, &workspace_id)?) {
        return Err("error.outside".into());
    }
    use std::io::Read;
    let mut data = Vec::new();
    f.take(64 * 1024 * 1024 + 1).read_to_end(&mut data)?;
    if data.len() > 64 * 1024 * 1024 {
        return Err("error.size".into());
    }
    Ok(data)
}
pub fn digest(b: &[u8]) -> String {
    format!("{:x}", Sha256::digest(b))
}
pub fn rows<P: Params>(c: &Connection, sql: &str, params: P) -> Result<Value> {
    let mut q = c.prepare(sql)?;
    let mut out = vec![];
    for row in q.query_map(params, |r| r.get::<_, String>(0))? {
        out.push(serde_json::from_str::<Value>(&row?)?)
    }
    Ok(Value::Array(out))
}
pub fn state(c: &Connection) -> Result<Value> {
    let selected = selected_root(c)?;
    let r = selected.as_ref().map(|root| root.path.to_string_lossy());
    let group = selected.as_ref().map(|root| &root.identity);
    let missing = r.is_none() && !preference(c, "workspaceFolderId", "")?.is_empty();
    let mut spaces=rows(c,"SELECT json_object('path',path,'fid',fid,'id',id,'name',name,'kind',kind,'archived',archived,'instructions',instructions,'memory',memory,'format',COALESCE((SELECT value FROM settings WHERE key='format:'||spaces.id),'docx')) FROM spaces WHERE root=? AND removed=0 ORDER BY pos,id",[group])?;
    if let Some(items) = spaces.as_array_mut() {
        items.retain_mut(|item| {
            let Some(fields) = item.as_object_mut() else {
                return false;
            };
            let path = fields.remove("path").unwrap_or(Value::Null);
            let identity = fields.remove("fid").unwrap_or(Value::Null);
            path.as_str()
                .and_then(|p| fid(Path::new(p)).ok())
                .as_deref()
                .is_some_and(|id| Some(id) == identity.as_str())
        });
    }
    Ok(
        json!({"root":r,"missingRoot":missing,"spaces":spaces,"language":preference(c,"language","en-US")?,"aiLanguage":preference(c,"aiLanguage","auto")?}),
    )
}

pub fn exists<P: Params>(c: &Connection, sql: &str, p: P) -> rusqlite::Result<bool> {
    c.prepare(sql)?.exists(p)
}
