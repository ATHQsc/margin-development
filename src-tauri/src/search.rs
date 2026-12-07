use crate::library::{rows, space, Result};
use rusqlite::{params, Connection};
use serde_json::{json, Value};
use std::path::Path;
pub fn search(c: &Connection, s: &str, text: &str, folder: &str) -> Result<Value> {
    let project = space(c, s)?;
    let query = text
        .split_whitespace()
        .take(16)
        .map(|w| format!("\"{}\"*", w.replace('"', "\"\"")))
        .collect::<Vec<_>>()
        .join(" AND ");
    if query.is_empty() {
        return Ok(json!([]));
    }
    let folder = Path::new(folder);
    if !folder
        .components()
        .all(|part| matches!(part, std::path::Component::Normal(_)))
    {
        return Err("error.folder".into());
    }
    let prefix = if folder.as_os_str().is_empty() {
        String::new()
    } else {
        format!("{}\\", project.join(folder).display())
    };
    // Choose one document per content hash inside the requested subtree.
    // A literal prefix also handles folder names containing SQL wildcards.
    rows(c, "WITH candidates AS (
                    SELECT hash, min(id) AS doc FROM docs
                    WHERE space=?1 AND state='ready' AND (?3='' OR instr(path,?3)=1)
                    GROUP BY hash
                )
                SELECT json_object('doc',c.doc,'anchor',pages.anchor,'text',snippet(pages,2,'','','…',24))
                FROM pages JOIN candidates c ON c.hash=pages.hash
                WHERE pages MATCH ?2 ORDER BY rank LIMIT 50", params![s,query,prefix])
}
