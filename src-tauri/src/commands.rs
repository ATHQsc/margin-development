use crate::library::*;
use rusqlite::{params, Connection, OptionalExtension};
use serde_json::{json, Value};
use std::{fs, io::Write, path::Path};
fn field<'a>(v: &'a Value, k: &str) -> Result<&'a str> {
    v[k].as_str().ok_or_else(|| "error.missingField".into())
}
pub fn dispatch(c: &mut Connection, op: &str, v: Value) -> Result<Value> {
    let s = v["space"].as_str().unwrap_or("");
    let d = v["doc"].as_str().unwrap_or("");
    match op {
        "appearance" => {
            return Ok(
                serde_json::from_str(&preference(c, "appearance", "null")?).unwrap_or(Value::Null)
            );
        }
        "setAppearance" => {
            let p = &v["value"];
            let catalog: Value =
                serde_json::from_str(include_str!("../../src/appearance-registry.json"))?;
            let themes = &catalog["themes"];
            let valid = p.as_object().is_some_and(|o| o.len() == 7)
                && themes.get(field(p, "theme")?).is_some()
                && themes[field(p, "light")?]["scheme"] == "light"
                && themes[field(p, "dark")?]["scheme"] == "dark"
                && (p["accent"] == "default"
                    || catalog["accents"].get(field(p, "accent")?).is_some())
                && matches!(field(p, "motion")?, "off" | "subtle" | "refined")
                && p["system"].is_boolean()
                && p["reduce"].is_boolean();
            if !valid {
                return Err("error.preference".into());
            }
            c.execute(
                "INSERT OR REPLACE INTO settings VALUES('appearance',?)",
                [p.to_string()],
            )?;
        }
        "overview" => {
            let base = workspace(c)?;
            let counts=rows(c,"SELECT json_object('id',w.id,'name',w.name,'total',(SELECT count(*) FROM docs WHERE space=w.id AND state<>'missing'),'ready',(SELECT count(*) FROM docs WHERE space=w.id AND state='ready'),'errors',(SELECT count(*) FROM docs WHERE space=w.id AND state='error'),'materials',(SELECT count(*) FROM entries WHERE space=w.id AND kind='Materiale'),'topics',(SELECT count(*) FROM entries WHERE space=w.id AND kind='Programă'),'assessed',(SELECT count(*) FROM entries WHERE space=w.id AND kind='Programă' AND body='Evaluat')) FROM spaces w WHERE root=? AND archived=0 AND removed=0 ORDER BY pos",[&base.identity])?;
            let deadlines=rows(c,"SELECT json_object('title',e.title,'body',e.body,'name',w.name) FROM entries e JOIN spaces w ON e.space=w.id WHERE w.root=? AND w.archived=0 AND w.removed=0 AND e.kind='Planificare' AND e.body>=? ORDER BY e.body LIMIT 20",params![base.identity,field(&v,"now")?])?;
            let activity=rows(c,"SELECT json_object('path',a.path,'event',a.event,'at',a.at) FROM activity a JOIN spaces w ON a.space=w.id WHERE w.root=? AND w.removed=0 ORDER BY seq DESC LIMIT 50",[&base.identity])?;
            return Ok(json!({"counts":counts,"deadlines":deadlines,"activity":activity}));
        }
        "preference" => {
            let key = field(&v, "key")?;
            let value = field(&v, "value")?;
            let stored = match (key, value) {
                ("language", "en-US" | "ro-RO") | ("aiLanguage", "auto" | "en-US" | "ro-RO") => {
                    key.to_string()
                }
                ("format", "pdf" | "docx") => {
                    space(c, s)?;
                    format!("format:{s}")
                }
                _ => return Err("error.preference".into()),
            };
            c.execute(
                "INSERT OR REPLACE INTO settings VALUES(?,?)",
                params![stored, value],
            )?;
        }
        "folders" => return crate::folders::manage(c, s, &v),
        "profile" => {
            let data: Option<String> = c
                .query_row("SELECT value FROM settings WHERE key='profile'", [], |r| {
                    r.get(0)
                })
                .optional()?;
            return Ok(data
                .map(|s| serde_json::from_str(&s))
                .transpose()?
                .unwrap_or(Value::Null));
        }
        "setProfile" => {
            let p = &v["profile"];
            for k in ["weekdays", "weekends"] {
                if p[k].as_u64().unwrap_or(1441) > 1440 {
                    return Err("error.duration".into());
                }
            }
            field(p, "objectives")?;
            field(p, "preferences")?;
            c.execute(
                "INSERT OR REPLACE INTO settings VALUES('profile',?)",
                [p.to_string()],
            )?;
        }
        "backups" => return Ok(json!(crate::backups::list(c)?)),
        "backup" => return Ok(json!(crate::backups::save(c)?)),
        "restoreBackup" => {
            if v["confirm"] != true {
                return Err("error.restore".into());
            }
            crate::backups::restore(c, field(&v, "name")?)?;
        }
        "state" => return state(c),
        "scan" => scan(c)?,
        "create" => {
            let tx = c.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
            let base = workspace(&tx)?;
            let p = base.path.join(name(field(&v, "name")?)?);
            let kind = field(&v, "kind")?;
            if !["materie", "proiect"].contains(&kind) {
                return Err("error.preference".into());
            }
            if !p.try_exists()? {
                fs::create_dir(&p)?;
            }
            use std::os::windows::fs::MetadataExt;
            if fs::symlink_metadata(&p)?.file_attributes() & 0x400 != 0 || !p.is_dir() {
                return Err("error.invalidFolder".into());
            }
            scoped(&base.path, &p)?;
            let previous: Option<bool> = tx
                .query_row(
                    "SELECT removed FROM spaces WHERE root=? AND fid=?",
                    params![base.identity, format!("{:?}", file_id::get_file_id(&p)?)],
                    |r| r.get(0),
                )
                .optional()?;
            if previous == Some(false) {
                return Err("error.conflict".into());
            }
            let sid = register(&tx, &base, &p)?;
            starters(&tx, &p, &sid)?;
            tx.execute(
                "UPDATE spaces SET kind=?,removed=0,archived=0 WHERE id=?",
                params![kind, sid],
            )?;
            tx.commit()?;
            return Ok(json!(sid));
        }
        "list" => {
            let base = workspace(c)?;
            if !exists(
                c,
                "SELECT 1 FROM spaces WHERE root=? AND id=? AND removed=0",
                params![base.identity, s],
            )? {
                return Err("error.workspace".into());
            }
            let docs = rows(
                c,
                "SELECT json_object('id',d.id,'path',d.path,
                  'relativePath',substr(d.path,length(w.path)+2),'state',d.state,
                  'error',d.error,'hash',d.hash)
                FROM docs d JOIN spaces w ON w.id=d.space
                WHERE d.space=? AND d.state<>'missing' ORDER BY d.path COLLATE NOCASE",
                [s],
            )?;
            let entries=rows(c,"SELECT json_object('id',id,'kind',kind,'title',title,'body',body,'updated',updated) FROM entries WHERE space=? ORDER BY updated DESC,id",[s])?;
            return Ok(json!({"docs":docs,"entries":entries}));
        }
        "next" => {
            let base = workspace(c)?;
            return Ok(c.query_row("SELECT json_object('id',d.id,'path',d.path) FROM docs d JOIN spaces w ON w.id=d.space WHERE w.root=? AND w.archived=0 AND w.removed=0 AND d.state='pending' AND d.id NOT IN (SELECT value FROM json_each(?2) WHERE type='text') ORDER BY d.rowid LIMIT 1",params![base.identity,v["deferred"].to_string()],|r|r.get::<_,String>(0)).optional()?.map(|j|serde_json::from_str(&j)).transpose()?.unwrap_or(Value::Null));
        }
        "bytes" => return Ok(json!(bytes(c, d)?)),
        "hash" => {
            let hash = digest(&bytes(c, d)?);
            let known = exists(c, "SELECT 1 FROM pages WHERE hash=?", [&hash])?;
            if known {
                c.execute(
                    "UPDATE docs SET hash=?,state='ready',error='' WHERE id=?",
                    params![hash, d],
                )?;
            }
            return Ok(json!({"hash":hash,"known":known}));
        }
        "index" => {
            let h = field(&v, "hash")?;
            if digest(&bytes(c, d)?) != h {
                return Err("error.changed".into());
            }
            let tx = c.transaction()?;
            if !exists(&tx, "SELECT 1 FROM pages WHERE hash=?", [h])? {
                for p in v["pages"].as_array().ok_or("error.pages")? {
                    tx.execute(
                        "INSERT INTO pages VALUES(?,?,?,?)",
                        params![
                            h,
                            field(p, "anchor")?,
                            field(p, "body")?,
                            p["confidence"].as_f64()
                        ],
                    )?;
                }
            }
            tx.execute(
                "UPDATE docs SET state='ready',hash=?,error='' WHERE id=?",
                params![h, d],
            )?;
            tx.commit()?;
        }
        "retry" | "error" => {
            doc(c, d)?;
            c.execute(
                "UPDATE docs SET state=?,error=? WHERE id=?",
                params![
                    if op == "retry" { "pending" } else { "error" },
                    v["error"].as_str().unwrap_or(""),
                    d
                ],
            )?;
        }
        "pages" => {
            doc(c, d)?;
            return rows(c,"SELECT json_object('anchor',anchor,'body',body,'confidence',confidence) FROM pages WHERE hash=(SELECT hash FROM docs WHERE id=? AND state='ready') ORDER BY rowid",[d]);
        }
        "search" => {
            let project = space(c, s)?;
            let query = field(&v, "query")?
                .split_whitespace()
                .take(16)
                .map(|w| format!("\"{}\"*", w.replace('"', "\"\"")))
                .collect::<Vec<_>>()
                .join(" AND ");
            if query.is_empty() {
                return Ok(json!([]));
            }
            let folder = Path::new(v["folder"].as_str().unwrap_or(""));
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
            return rows(c, "WITH candidates AS (
                    SELECT hash, min(id) AS doc FROM docs
                    WHERE space=?1 AND state='ready' AND (?3='' OR instr(path,?3)=1)
                    GROUP BY hash
                )
                SELECT json_object('doc',c.doc,'anchor',pages.anchor,'text',snippet(pages,2,'','','…',24))
                FROM pages JOIN candidates c ON c.hash=pages.hash
                WHERE pages MATCH ?2 ORDER BY rank LIMIT 50", params![s,query,prefix]);
        }
        "rename" => {
            let p = space(c, s)?;
            let to = p.with_file_name(name(field(&v, "name")?)?);
            if to.exists() {
                return Err("error.conflict".into());
            }
            fs::rename(p, to)?;
            scan(c)?;
        }
        "folder" => {
            let p = space(c, s)?;
            fs::create_dir(p.join(name(field(&v, "name")?)?))?;
        }
        "explore" => {
            let p = space(c, s)?;
            std::process::Command::new("explorer.exe").arg(p).spawn()?;
        }
        "moveSpace" => {
            let from = space(c, s)?;
            let parent = v["destination"].as_str().unwrap_or("");
            let to = if parent.is_empty() {
                root(c)?
            } else {
                space(c, parent)?
            }
            .join(from.file_name().ok_or("error.folderName")?);
            if to.starts_with(&from) || to.exists() {
                return Err("error.destination".into());
            }
            fs::rename(from, to)?;
            scan(c)?;
        }
        "archive" | "restore" | "delete" => {
            let base = workspace(c)?;
            if op == "delete" && v["confirm"] != true {
                return Err("error.remove".into());
            }
            c.execute(
                "UPDATE spaces SET removed=?,archived=? WHERE id=? AND root=?",
                params![op == "delete", op == "archive", s, base.identity],
            )?;
        }
        "up" | "down" => {
            space(c, s)?;
            let base = workspace(c)?;
            let tx = c.transaction()?;
            let pos: i64 = tx.query_row("SELECT pos FROM spaces WHERE id=?", [s], |r| r.get(0))?;
            let cmp = if op == "up" {
                "< ? ORDER BY pos DESC"
            } else {
                "> ? ORDER BY pos ASC"
            };
            let next=tx.query_row(&format!("SELECT id,pos FROM spaces WHERE removed=0 AND root=? AND pos {cmp} LIMIT 1"),params![base.identity,pos],|r|Ok((r.get::<_,String>(0)?,r.get::<_,i64>(1)?))).optional()?;
            if let Some((other, n)) = next {
                tx.execute("UPDATE spaces SET pos=? WHERE id=?", params![pos, other])?;
                tx.execute("UPDATE spaces SET pos=? WHERE id=?", params![n, s])?;
            }
            tx.commit()?;
        }
        "context" => {
            space(c, s)?;
            c.execute(
                "UPDATE spaces SET instructions=?,memory=? WHERE id=?",
                params![field(&v, "instructions")?, field(&v, "memory")?, s],
            )?;
        }
        "save" => {
            space(c, s)?;
            let eid = v["id"].as_str().map(String::from).unwrap_or_else(id);
            let tx = c.transaction()?;
            tx.execute("INSERT INTO revisions(entry,title,body) SELECT id,title,body FROM entries WHERE id=? AND space=?",params![eid,s])?;
            tx.execute("INSERT INTO entries VALUES(?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET title=excluded.title,body=excluded.body,updated=CURRENT_TIMESTAMP WHERE entries.space=excluded.space",params![eid,s,field(&v,"kind")?,field(&v,"title")?,field(&v,"body")?])?;
            tx.commit()?;
            return Ok(json!(eid));
        }
        "evidence" => {
            space(c, s)?;
            return rows(c,"SELECT json_object('doc',v.doc,'anchor',v.anchor,'path',coalesce(d.path,v.path),'quote',v.quote,'stale',CASE WHEN d.hash=v.hash AND d.state='ready' AND d.space=e.space THEN 0 ELSE 1 END) FROM evidence v JOIN entries e ON e.id=v.entry LEFT JOIN docs d ON v.doc=d.id WHERE e.space=? AND e.id=?",params![s,field(&v,"id")?]);
        }
        "attach" => {
            space(c, s)?;
            let n=c.execute("INSERT OR REPLACE INTO evidence SELECT e.id,d.id,d.hash,p.anchor,d.path,substr(p.body,1,1200) FROM entries e JOIN docs d ON d.space=e.space JOIN pages p ON p.hash=d.hash WHERE e.space=? AND e.id=? AND d.id=? AND d.state='ready' AND p.anchor=?",params![s,field(&v,"id")?,d,field(&v,"anchor")?])?;
            if n == 0 {
                return Err("error.passage".into());
            }
        }
        "curriculumImport" => {
            space(c, s)?;
            let tx = c.transaction()?;
            for topic in v["topics"].as_array().ok_or("error.selection")? {
                let title = field(topic, "title")?;
                let anchor = field(topic, "anchor")?;
                let eid = id();
                tx.execute("INSERT INTO entries VALUES(?,?,'Programă',?,'Materiale lipsă',CURRENT_TIMESTAMP)",params![eid,s,title])?;
                let n=tx.execute("INSERT INTO evidence SELECT ?,d.id,d.hash,p.anchor,d.path,substr(p.body,1,1200) FROM docs d JOIN pages p ON p.hash=d.hash WHERE d.id=? AND d.space=? AND d.state='ready' AND p.anchor=?",params![eid,d,s,anchor])?;
                if n != 1 {
                    return Err("error.source".into());
                }
            }
            tx.commit()?;
        }
        "versions" => {
            space(c, s)?;
            return rows(c,"SELECT json_object('title',r.title,'body',r.body,'saved',saved) FROM revisions r JOIN entries e ON e.id=r.entry WHERE e.space=? AND e.id=? ORDER BY r.id DESC",params![s,field(&v,"id")?]);
        }
        "removeEntry" => {
            space(c, s)?;
            if v["confirm"] != true {
                return Err("error.delete".into());
            }
            c.execute(
                "DELETE FROM entries WHERE space=? AND id=?",
                params![s, field(&v, "id")?],
            )?;
        }
        "export" => {
            let p = space(c, s)?;
            let dir = generated(c, s, &p)?;
            let filename = name(field(&v, "name")?)?;
            if !["pdf", "docx", "txt", "json"].contains(
                &Path::new(filename)
                    .extension()
                    .and_then(|e| e.to_str())
                    .unwrap_or(""),
            ) {
                return Err("error.format".into());
            }
            let data: Vec<u8> = serde_json::from_value(v["bytes"].clone())?;
            let tmp = dir.join(format!(".{}.tmp", id()));
            let mut f = fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&tmp)?;
            f.write_all(&data)?;
            f.sync_all()?;
            drop(f);
            let target = dir.join(filename);
            let result = fs::hard_link(&tmp, &target);
            fs::remove_file(tmp)?;
            result?;
            return Ok(json!(target));
        }
        _ => return Err("error.command".into()),
    }
    Ok(Value::Null)
}
