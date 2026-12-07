use crate::library::{id, open, root, Result};
use rusqlite::{Connection, OpenFlags};
use std::path::{Path, PathBuf};
use std::{
    fs,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
fn dir(c: &Connection) -> Result<PathBuf> {
    let p = Path::new(c.path().ok_or("error.database")?)
        .parent()
        .ok_or("error.directory")?
        .join("backups");
    fs::create_dir_all(&p)?;
    Ok(p)
}
pub fn list(c: &Connection) -> Result<Vec<String>> {
    let mut items = vec![];
    for entry in fs::read_dir(dir(c)?)? {
        let e = entry?;
        let n = e.file_name().to_string_lossy().to_string();
        if e.file_type()?.is_file()
            && (n.starts_with("Margin-") || n.starts_with("BAC-"))
            && n.ends_with(".sqlite")
        {
            items.push(n)
        }
    }
    items.sort_by_cached_key(|n| {
        std::cmp::Reverse(
            n.split('-')
                .nth(1)
                .and_then(|v| v.parse::<u64>().ok())
                .unwrap_or_default(),
        )
    });
    Ok(items)
}
pub fn save(c: &Connection) -> Result<String> {
    save_at(c, SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs())
}
fn save_at(c: &Connection, timestamp: u64) -> Result<String> {
    let folder = dir(c)?;
    let tmp = folder.join(format!("{}.tmp", id()));
    let name = format!("Margin-{}-{}.sqlite", timestamp, id());
    let publish = || -> Result<()> {
        c.backup("main", &tmp, None)?;
        fs::rename(&tmp, folder.join(&name))?;
        Ok(())
    };
    if let Err(error) = publish() {
        let _ = fs::remove_file(tmp);
        return Err(error);
    }
    Ok(name)
}
pub(crate) fn daily_at(c: &Connection, now: u64, completed: &mut Option<u64>) -> Result<()> {
    // Both midnights use the local UTC offset for their own date, including DST changes.
    let (start, end): (u64, u64) = c.query_row(
        "SELECT unixepoch(?1,'unixepoch','localtime','start of day','utc'),
                unixepoch(?1,'unixepoch','localtime','start of day','+1 day','utc')",
        [now],
        |r| Ok((r.get(0)?, r.get(1)?)),
    )?;
    if *completed == Some(start) || root(c).is_err() {
        return Ok(());
    }
    // Serialize the check and publication across running Margin instances.
    let lock = fs::OpenOptions::new()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(dir(c)?.join("daily.lock"))?;
    lock.lock()?;
    if !list(c)?
        .iter()
        .filter_map(|n| n.split('-').nth(1)?.parse::<u64>().ok())
        .any(|t| (start..end).contains(&t))
    {
        save_at(c, now)?;
    }
    *completed = Some(start);
    Ok(())
}
pub fn start_daily(path: PathBuf) {
    std::thread::spawn(move || {
        let mut completed = None;
        loop {
            let check = open(&path).and_then(|c| {
                daily_at(
                    &c,
                    SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs(),
                    &mut completed,
                )
            });
            if let Err(e) = check {
                eprintln!("Backup: {e}");
            }
            std::thread::sleep(Duration::from_secs(60));
        }
    });
}
pub fn restore(c: &mut Connection, name: &str) -> Result<()> {
    if !list(c)?.iter().any(|n| n == name) {
        return Err("error.backup".into());
    }
    let path = dir(c)?.join(name);
    let source = Connection::open_with_flags(&path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
    let check: String = source.query_row("PRAGMA integrity_check", [], |r| r.get(0))?;
    let version: i32 = source.query_row("PRAGMA user_version", [], |r| r.get(0))?;
    if check != "ok" || !(1..=2).contains(&version) {
        return Err("error.damaged".into());
    }
    save(c)?;
    let job = rusqlite::backup::Backup::new(&source, c)?;
    job.run_to_completion(128, std::time::Duration::from_millis(10), None)?;
    drop(job);
    crate::library::migrate(c)?;
    Ok(())
}
