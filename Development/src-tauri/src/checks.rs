use crate::{commands::dispatch, library::*};
use rusqlite::Connection;
use serde_json::json;
use std::fs;
struct Fixture(std::path::PathBuf);
#[test]
#[ignore = "Runs three synthetic disk libraries; use node scripts/backend-benchmark.mjs"]
fn library_stress() -> Result<()> {
    use std::time::Instant;
    let templates = std::path::PathBuf::from(std::env::var("MARGIN_STRESS_TEMPLATES")?);
    for size in [100, 1000, 5000] {
        let tmp = Fixture(std::env::temp_dir().join(id()));
        fs::create_dir(&tmp.0)?;
        let database = tmp.0.join("stress.sqlite");
        let mut c = open(&database)?;
        migrate(&mut c)?;
        create_workspace(&mut c, &tmp.0, "Study")?;
        let project = dispatch(&mut c, "create", json!({"name":"Biology","kind":"proiect"}))?;
        let dir = space(&c, project.as_str().unwrap())?.join("Library");
        for i in 0..size {
            let ext = [
                "txt", "md", "txt", "md", "txt", "md", "pdf", "docx", "png", "pdf",
            ][i % 10];
            let path = dir.join(format!("unit-{i}.{ext}"));
            match ext {
                "md" | "txt" => fs::write(
                    path,
                    format!("Țările din Europa. Academic evidence on coastal ecosystems, unit{i}."),
                )?,
                _ => {
                    fs::copy(
                        templates.join(if i % 10 == 9 {
                            "scan.pdf".into()
                        } else {
                            format!("sample.{ext}")
                        }),
                        path,
                    )?;
                }
            }
        }
        let start = Instant::now();
        scan(&mut c)?;
        let discovery = start.elapsed().as_millis();
        let start = Instant::now();
        let mut reopen = 0;
        let mut unique = 0;
        for i in 0..size {
            if i == size / 2 {
                drop(c);
                let t = Instant::now();
                c = open(&database)?;
                migrate(&mut c)?;
                assert_eq!(state(&c)?["spaces"][0]["id"], project);
                let pending: usize =
                    c.query_row("SELECT count(*) FROM docs WHERE state='pending'", [], |r| {
                        r.get(0)
                    })?;
                assert_eq!(pending, size - i);
                reopen = t.elapsed().as_micros();
            }
            let next = dispatch(&mut c, "next", json!({}))?;
            let doc = next["id"].as_str().ok_or("missing queue item")?;
            let check = dispatch(&mut c, "hash", json!({"doc":doc}))?;
            if check["known"] == true {
                continue;
            }
            let data = bytes(&c, doc)?;
            let path = next["path"].as_str().unwrap();
            let body = if path.ends_with(".txt") || path.ends_with(".md") {
                std::str::from_utf8(&data)?
            } else {
                "Academic evidence about photosynthesis and coastal ecosystems."
            };
            dispatch(
                &mut c,
                "index",
                json!({"doc":doc,"hash":check["hash"],"pages":[{"anchor":"1","body":body}]}),
            )?;
            unique += 1;
        }
        let indexing = start.elapsed().as_millis();
        assert_eq!(unique, size * 6 / 10 + 4);
        assert!(dispatch(&mut c, "next", json!({}))?.is_null());
        let t = Instant::now();
        scan(&mut c)?;
        let rescan = t.elapsed().as_millis();
        assert!(dispatch(&mut c, "next", json!({}))?.is_null());
        let t = Instant::now();
        assert_eq!(
            dispatch(&mut c, "list", json!({"space":project}))?["docs"]
                .as_array()
                .unwrap()
                .len(),
            size
        );
        let list = t.elapsed().as_micros();
        let mut search = vec![];
        for i in 0..30 {
            let t = Instant::now();
            let query = format!("tarile unit{}", (i * 10) % size);
            assert!(
                !dispatch(&mut c, "search", json!({"space":project,"query":query}))?
                    .as_array()
                    .unwrap()
                    .is_empty()
            );
            search.push(t.elapsed().as_micros());
        }
        search.sort_unstable();
        assert_eq!(
            c.query_row("PRAGMA integrity_check", [], |r| r.get::<_, String>(0))?,
            "ok"
        );
        let memory = std::process::Command::new("powershell.exe")
            .args([
                "-NoProfile",
                "-Command",
                &format!("(Get-Process -Id {}).PeakWorkingSet64", std::process::id()),
            ])
            .output()?;
        let peak = String::from_utf8(memory.stdout)?.trim().parse::<u64>()?;
        println!("size={size} scan_ms={discovery} index_ms={indexing} reopen_us={reopen} rescan_ms={rescan} list_us={list} search_p95_us={} process_lifetime_peak_mib={:.1}", search[28],peak as f64/1048576.);
    }
    Ok(())
}
impl Drop for Fixture {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}
#[test]
fn explorer_to_search_and_workspace_lifecycle() -> Result<()> {
    let base = Fixture(std::env::temp_dir().join(id()));
    fs::create_dir(&base.0)?;
    let mut c = Connection::open_in_memory()?;
    migrate(&mut c)?;
    initialize(&mut c, &base.0)?;
    assert_eq!(state(&c)?["spaces"], json!([]));
    for label in ["Română", "Istorie"] {
        dispatch(&mut c, "create", json!({"name":label,"kind":"materie"}))?;
    }
    let snapshot = state(&c)?;
    let s = snapshot["spaces"][0]["id"].clone();
    let src = base.0.join("Română/Library/Lecție.md");
    fs::write(&src, "Țările române și cetățile.")?;
    scan(&mut c)?;
    let first = dispatch(&mut c, "next", json!({}))?;
    let hash = dispatch(&mut c, "hash", json!({"doc":first["id"]}))?;
    dispatch(
        &mut c,
        "index",
        json!({"doc":first["id"],"hash":hash["hash"],"pages":[{"anchor":"§ 1","body":"Țările române și cetățile."}]}),
    )?;
    assert_eq!(
        dispatch(&mut c, "search", json!({"space":s,"query":"tarile"}))?[0]["doc"],
        first["id"]
    );
    fs::copy(&src, base.0.join("Română/Copie.md"))?;
    scan(&mut c)?;
    let dup = dispatch(&mut c, "next", json!({}))?;
    assert_eq!(
        dispatch(&mut c, "hash", json!({"doc":dup["id"]}))?["known"],
        true
    );
    assert_eq!(
        dispatch(&mut c, "search", json!({"space":s,"query":"române"}))?
            .as_array()
            .unwrap()
            .len(),
        1
    );
    assert!(dispatch(
        &mut c,
        "search",
        json!({"space":snapshot["spaces"][1]["id"],"query":"române"})
    )?
    .as_array()
    .unwrap()
    .is_empty());
    dispatch(
        &mut c,
        "context",
        json!({"space":s,"memory":"Eseu","instructions":"Explică termenii"}),
    )?;
    let note = dispatch(
        &mut c,
        "save",
        json!({"space":s,"title":"Eseu","body":"Prima versiune","kind":"Materiale"}),
    )?;
    dispatch(
        &mut c,
        "save",
        json!({"space":s,"id":note,"title":"Eseu","body":"Corectură","kind":"Materiale"}),
    )?;
    dispatch(&mut c, "rename", json!({"space":s,"name":"Literatură"}))?;
    assert_eq!(state(&c)?["spaces"][0]["memory"], "Eseu");
    assert_eq!(
        dispatch(&mut c, "versions", json!({"space":s,"id":note}))?[0]["body"],
        "Prima versiune"
    );
    let doc_id = first["id"].as_str().unwrap();
    let (_, moved) = doc(&c, doc_id)?;
    assert!(moved.starts_with(base.0.canonicalize()?.join("Literatură")));
    fs::write(&moved, "Revizie nouă")?;
    scan(&mut c)?;
    let changed = dispatch(&mut c, "next", json!({}))?;
    assert_eq!(changed["id"], first["id"]);
    assert!(dispatch(&mut c, "delete", json!({"space":s})).is_err());
    dispatch(&mut c, "delete", json!({"space":s,"confirm":true}))?;
    scan(&mut c)?;
    assert!(moved.exists());
    assert!(space(&c, s.as_str().unwrap()).is_err());
    Ok(())
}
#[test]
fn invalid_folder_names_are_rejected() {
    for s in ["..", "COM1.txt", "A/B", "A\\B", "folder:stream", "nul", "."] {
        assert!(name(s).is_err(), "{s}")
    }
}

#[test]
fn daily_backup_crosses_midnight_and_deduplicates_wakeups() -> Result<()> {
    let base = Fixture(std::env::temp_dir().join(id()));
    fs::create_dir(&base.0)?;
    let path = base.0.join("library.sqlite");
    let mut c = open(&path)?;
    migrate(&mut c)?;
    let midnight: u64 = c.query_row("SELECT unixepoch('2030-07-12 00:00:00','utc')", [], |r| {
        r.get(0)
    })?;
    let mut completed = None;
    crate::backups::daily_at(&c, midnight - 60, &mut completed)?;
    assert!(completed.is_none());
    create_workspace(&mut c, &base.0, "Test")?;
    crate::backups::daily_at(&c, midnight - 59, &mut completed)?;
    crate::backups::daily_at(&c, midnight - 1, &mut completed)?;
    assert_eq!(crate::backups::list(&c)?.len(), 1);
    c.execute_batch(
        "CREATE TABLE overnight(note TEXT); INSERT INTO overnight VALUES ('second day')",
    )?;
    let wake = midnight + 60;
    let barrier = &std::sync::Barrier::new(2);
    let second_instance = open(&path)?;
    std::thread::scope(|scope| -> Result<()> {
        let second = scope.spawn(move || {
            barrier.wait();
            crate::backups::daily_at(&second_instance, wake, &mut None)
        });
        barrier.wait();
        crate::backups::daily_at(&c, wake, &mut completed)?;
        second.join().unwrap()
    })?;
    crate::backups::daily_at(&c, wake + 60, &mut None)?;
    let copies = crate::backups::list(&c)?;
    assert_eq!(copies.len(), 2);
    let new_backup = Connection::open(base.0.join("backups").join(&copies[0]))?;
    assert_eq!(
        new_backup.query_row("SELECT note FROM overnight", [], |r| r.get::<_, String>(0))?,
        "second day"
    );
    Ok(())
}
#[test]
fn backup_recovers_academic_state_and_keeps_originals() -> Result<()> {
    let dir = Fixture(std::env::temp_dir().join(id()));
    fs::create_dir(&dir.0)?;
    let root = dir.0.join("Academic");
    fs::create_dir(&root)?;
    let mut c = open(&dir.0.join("library.sqlite"))?;
    migrate(&mut c)?;
    initialize(&mut c, &root)?;
    assert_eq!(state(&c)?["spaces"], json!([]));
    for label in ["Română", "Istorie"] {
        dispatch(&mut c, "create", json!({"name":label,"kind":"materie"}))?;
    }
    let s = state(&c)?["spaces"][0]["id"].clone();
    dispatch(
        &mut c,
        "context",
        json!({"space":s,"instructions":"Învață","memory":"Prima versiune"}),
    )?;
    let backup = crate::backups::save(&c)?;
    dispatch(
        &mut c,
        "context",
        json!({"space":s,"instructions":"","memory":"Editare"}),
    )?;
    let original = root.join("Română/Library/sursă.txt");
    fs::write(&original, "Neschimbat")?;
    crate::backups::restore(&mut c, &backup)?;
    assert_eq!(state(&c)?["spaces"][0]["memory"], "Prima versiune");
    assert_eq!(fs::read_to_string(original)?, "Neschimbat");
    assert!(crate::backups::list(&c)?.len() >= 2);
    assert!(crate::backups::restore(&mut c, "../library.sqlite").is_err());
    Ok(())
}
#[test]
fn folder_search_scopes_duplicates_before_limiting_hits() -> Result<()> {
    let base = Fixture(std::env::temp_dir().join(id()));
    fs::create_dir(&base.0)?;
    let mut c = Connection::open_in_memory()?;
    migrate(&mut c)?;
    initialize(&mut c, &base.0)?;
    let project = dispatch(&mut c, "create", json!({"name":"Study","kind":"proiect"}))?;
    let root = space(&c, project.as_str().unwrap())?;
    for (n, rel, hash) in [
        ("a", "Notes_extra/one.txt", "shared"),
        ("z", "Notes/sub/one.txt", "shared"),
        ("b", "Notes_extra/two.txt", "other"),
    ] {
        c.execute("INSERT INTO docs(id,space,fid,path,stamp,hash,state,seen) VALUES(?1,?2,?1,?3,'1',?4,'ready','now')",
            rusqlite::params![n,project.as_str(),root.join(rel.replace("/", "\\")).to_string_lossy(),hash])?;
    }
    for i in 0..60 {
        c.execute(
            "INSERT INTO pages VALUES('other',?1,'needle',100)",
            [i.to_string()],
        )?;
    }
    c.execute(
        "INSERT INTO pages VALUES('shared','1','a single needle in these notes',100)",
        [],
    )?;
    let hits = dispatch(
        &mut c,
        "search",
        json!({"space":project,"folder":"Notes","query":"needle"}),
    )?;
    assert_eq!(hits.as_array().unwrap().len(), 1);
    assert_eq!(hits[0]["doc"], "z");
    let all = dispatch(&mut c, "search", json!({"space":project,"query":"needle"}))?;
    assert_eq!(all.as_array().unwrap().len(), 50);
    Ok(())
}
#[test]
fn retrieval_latency_on_ten_thousand_sections() -> Result<()> {
    let folder = Fixture(std::env::temp_dir().join(id()));
    fs::create_dir(&folder.0)?;
    let mut c = Connection::open_in_memory()?;
    migrate(&mut c)?;
    initialize(&mut c, &folder.0)?;
    assert_eq!(state(&c)?["spaces"], json!([]));
    for label in ["Română", "Istorie"] {
        dispatch(&mut c, "create", json!({"name":label,"kind":"materie"}))?;
    }
    let s = state(&c)?["spaces"][0]["id"].clone();
    let hash = "fixture";
    c.execute("INSERT INTO docs(id,space,fid,path,stamp,hash,state,seen) VALUES('sample',?,'id','sample.txt','v1',?,'ready','now')",rusqlite::params![s.as_str(),hash])?;
    let tx = c.transaction()?;
    for i in 0..10000 {
        tx.execute(
            "INSERT INTO pages VALUES(?,?,?,100)",
            rusqlite::params![
                hash,
                i.to_string(),
                format!("Formarea statului și istoria regiunii {i}")
            ],
        )?;
    }
    tx.commit()?;
    let mut times = vec![];
    for i in 0..50 {
        let start = std::time::Instant::now();
        let hits = dispatch(
            &mut c,
            "search",
            json!({"space":s,"query":format!("regiunii {}",8000+i)}),
        )?;
        assert!(!hits.as_array().unwrap().is_empty());
        times.push(start.elapsed().as_millis());
    }
    times.sort_unstable();
    println!("10k FTS5 sections, warm in-memory p95: {} ms", times[47]);
    assert!(times[47] < 300);
    Ok(())
}

#[test]
fn nested_workspace_move_preserves_evidence_and_updates_modified_status() -> Result<()> {
    let folder = Fixture(std::env::temp_dir().join(id()));
    fs::create_dir(&folder.0)?;
    let mut c = Connection::open_in_memory()?;
    migrate(&mut c)?;
    initialize(&mut c, &folder.0)?;
    assert_eq!(state(&c)?["spaces"], json!([]));
    for label in ["Română", "Istorie"] {
        dispatch(&mut c, "create", json!({"name":label,"kind":"materie"}))?;
    }
    let spaces = state(&c)?;
    let s = spaces["spaces"][0]["id"].clone();
    let parent = spaces["spaces"][1]["id"].clone();
    fs::write(folder.0.join("Română/Library/Eseu.txt"), "Basmul cult")?;
    scan(&mut c)?;
    let d = dispatch(&mut c, "next", json!({}))?["id"].clone();
    let h = digest(b"Basmul cult");
    dispatch(
        &mut c,
        "index",
        json!({"doc":d,"hash":h,"pages":[{"anchor":"§ 1","body":"Basmul cult"}]}),
    )?;
    let note = dispatch(
        &mut c,
        "save",
        json!({"space":s,"kind":"Materiale","title":"Basm","body":"Eseu"}),
    )?;
    dispatch(
        &mut c,
        "attach",
        json!({"space":s,"id":note,"doc":d,"anchor":"§ 1"}),
    )?;
    dispatch(&mut c, "moveSpace", json!({"space":s,"destination":parent}))?;
    assert!(dispatch(
        &mut c,
        "folders",
        json!({"space":parent,"operation":"new","path":"Română","name":"wrong"})
    )
    .is_err());
    let list = dispatch(&mut c, "list", json!({"space":s}))?;
    assert_eq!(list["docs"][0]["id"], d);
    assert_eq!(
        dispatch(&mut c, "search", json!({"space":parent,"query":"basmul"}))?
            .as_array()
            .unwrap()
            .len(),
        0
    );
    let original = folder.0.join("Istorie/Română/Library/Eseu.txt");
    fs::write(original, "Text suplimentar")?;
    scan(&mut c)?;
    let evidence = dispatch(&mut c, "evidence", json!({"space":s,"id":note}))?;
    assert_eq!(evidence[0]["stale"], 1);
    assert_eq!(evidence[0]["quote"], "Basmul cult");
    Ok(())
}

#[test]
fn copying_one_document_does_not_starve_other_files() -> Result<()> {
    use std::os::windows::fs::OpenOptionsExt;
    let base = Fixture(std::env::temp_dir().join(id()));
    fs::create_dir(&base.0)?;
    let mut c = Connection::open_in_memory()?;
    migrate(&mut c)?;
    initialize(&mut c, &base.0)?;
    assert_eq!(state(&c)?["spaces"], json!([]));
    for label in ["Română", "Istorie"] {
        dispatch(&mut c, "create", json!({"name":label,"kind":"materie"}))?;
    }
    let dir = base.0.join("Română/Library");
    let path = dir.join("Primul.txt");
    fs::write(&path, "În curs")?;
    scan(&mut c)?;
    let first = dispatch(&mut c, "next", json!({}))?;
    let lock = fs::OpenOptions::new()
        .write(true)
        .share_mode(1)
        .open(&path)?;
    assert!(dispatch(&mut c, "hash", json!({"doc":first["id"]}))
        .unwrap_err()
        .to_string()
        .contains("error.copying"));
    fs::write(dir.join("Gata.txt"), "Complet")?;
    scan(&mut c)?;
    let other = dispatch(&mut c, "next", json!({"deferred":[first["id"]]}))?;
    assert!(other["path"].as_str().unwrap().ends_with("Gata.txt"));
    drop(lock);
    assert_eq!(dispatch(&mut c, "next", json!({}))?["id"], first["id"]);
    Ok(())
}

#[test]
fn legacy_upgrade_and_localized_roles_survive_reopen() -> Result<()> {
    let base = Fixture(std::env::temp_dir().join(id()));
    fs::create_dir(&base.0)?;
    let root = base.0.join("Academic");
    fs::create_dir(&root)?;
    let legacy = root.join("Existing");
    fs::create_dir(&legacy)?;
    let db = base.0.join("old.sqlite");
    let mut old = open(&db)?;
    old.execute_batch(include_str!("../fixtures/v1.sql"))?;
    initialize(&mut old, &root)?;
    let legacy = legacy.canonicalize()?;
    let identity = format!("{:?}", file_id::get_file_id(&legacy)?);
    old.execute("INSERT INTO spaces(id,root,fid,path,name,pos,memory) VALUES('keep',?,?,?,'Existing',1,'user memory')",rusqlite::params![root.canonicalize()?.to_string_lossy(),identity,legacy.to_string_lossy()])?;
    for kind in ["Conversații", "Programă"] {
        old.execute(
            "INSERT INTO entries VALUES(?, 'keep',?,'title','body',CURRENT_TIMESTAMP)",
            [kind, kind],
        )?;
    }
    let original = legacy.join("lesson.txt");
    fs::write(&original, "Lecție despre știință.")?;
    // Populate v1's index before migrating, using the original schema.
    scan(&mut old)?;
    let doc_id = dispatch(&mut old, "next", json!({}))?["id"].clone();
    let hash = digest(&fs::read(&original)?);
    dispatch(
        &mut old,
        "index",
        json!({"doc":doc_id,"hash":hash,"pages":[{"anchor":"§ 1","body":"Lecție despre știință."}]}),
    )?;
    dispatch(
        &mut old,
        "attach",
        json!({"id":"Conversații","space":"keep","doc":doc_id,"anchor":"§ 1"}),
    )?;
    old.execute("DELETE FROM settings WHERE key='workspaceFolderId'", [])?;
    drop(old);
    let copy = base.0.join("migration.sqlite");
    fs::copy(&db, &copy)?;
    let mut c = open(&copy)?;
    migrate(&mut c)?;
    migrate(&mut c)?;
    assert!(state(&c)?["root"].is_null());
    initialize(&mut c, &root)?;
    scan(&mut c)?;
    let snap = state(&c)?;
    assert_eq!(snap["language"], "ro-RO");
    assert_eq!(snap["spaces"][0]["id"], "keep");
    assert_eq!(snap["spaces"][0]["memory"], "user memory");
    dispatch(&mut c, "rename", json!({"space":"keep","name":"Renamed"}))?;
    assert_eq!(
        dispatch(&mut c, "search", json!({"space":"keep","query":"stiinta"}))?[0]["doc"],
        doc_id
    );
    assert_eq!(
        dispatch(
            &mut c,
            "evidence",
            json!({"space":"keep","id":"Conversații"})
        )?[0]["stale"],
        0
    );
    assert!(dispatch(&mut c, "next", json!({}))?.is_null());
    assert_eq!(
        dispatch(&mut c, "list", json!({"space":"keep"}))?["entries"]
            .as_array()
            .unwrap()
            .len(),
        2
    );
    dispatch(
        &mut c,
        "create",
        json!({"name":"Biologie","kind":"materie"}),
    )?;
    let sid = state(&c)?["spaces"][1]["id"].as_str().unwrap().to_owned();
    dispatch(
        &mut c,
        "preference",
        json!({"key":"language","value":"en-US"}),
    )?;
    dispatch(
        &mut c,
        "preference",
        json!({"key":"aiLanguage","value":"ro-RO"}),
    )?;
    dispatch(
        &mut c,
        "preference",
        json!({"key":"format","value":"pdf","space":sid}),
    )?;
    let dir = root.join("Biologie");
    fs::rename(dir.join("Materiale"), dir.join("Exports"))?;
    let out = dispatch(
        &mut c,
        "export",
        json!({"space":sid,"name":"text.txt","bytes":[65]}),
    )?;
    assert!(out.as_str().unwrap().ends_with(r"Exports\text.txt"));
    assert!(dir.join("Bibliotecă").is_dir() && !dir.join("Library").exists());
    let explorer = root.join("Botany");
    fs::create_dir(&explorer)?;
    fs::write(explorer.join("Context"), "original")?;
    fs::write(explorer.join("specimen.txt"), "Știință")?;
    scan(&mut c)?;
    scan(&mut c)?;
    assert_eq!(fs::read_dir(&explorer)?.count(), 2);
    assert_eq!(fs::read_to_string(explorer.join("Context"))?, "original");
    drop(c);
    let c = open(&copy)?;
    let snap = state(&c)?;
    assert_eq!(snap["spaces"].as_array().unwrap().len(), 3);
    assert_eq!(snap["language"], "en-US");
    assert_eq!(snap["aiLanguage"], "ro-RO");
    assert_eq!(snap["spaces"][1]["format"], "pdf");
    assert_eq!(
        fs::read_to_string(explorer.join("specimen.txt"))?,
        "Știință"
    );
    Ok(())
}

#[test]
fn explicit_workspace_management_preserves_identity() -> Result<()> {
    let base = Fixture(std::env::temp_dir().join(id()));
    fs::create_dir(&base.0)?;
    let mut c = Connection::open_in_memory()?;
    migrate(&mut c)?;
    initialize(&mut c, &base.0)?;
    for n in ["A", "B"] {
        dispatch(&mut c, "create", json!({"name":n,"kind":"proiect"}))?;
    }
    let sid = state(&c)?["spaces"][1]["id"].clone();
    assert!(dispatch(&mut c, "create", json!({"name":"B","kind":"proiect"})).is_err());
    dispatch(&mut c, "up", json!({"space":sid}))?;
    assert_eq!(state(&c)?["spaces"][0]["id"], sid);
    dispatch(&mut c, "archive", json!({"space":sid}))?;
    assert_eq!(state(&c)?["spaces"][0]["archived"], 1);
    dispatch(&mut c, "restore", json!({"space":sid}))?;
    assert_eq!(state(&c)?["spaces"][0]["archived"], 0);
    dispatch(&mut c, "delete", json!({"space":sid,"confirm":true}))?;
    dispatch(&mut c, "create", json!({"name":"B","kind":"materie"}))?;
    assert_eq!(state(&c)?["spaces"][0]["id"], sid);
    Ok(())
}

#[test]
fn first_run_recovery_and_project_layout() -> Result<()> {
    let base = Fixture(std::env::temp_dir().join(id()));
    fs::create_dir(&base.0)?;
    let db = base.0.join("library.sqlite");
    let mut c = open(&db)?;
    migrate(&mut c)?;
    let legacy = base.0.join("Legacy");
    fs::create_dir(&legacy)?;
    c.execute(
        "INSERT INTO settings VALUES('root',?)",
        [legacy.to_string_lossy()],
    )?;
    assert!(state(&c)?["root"].is_null());
    assert!(dispatch(
        &mut c,
        "create",
        json!({"name":"Do not create","kind":"proiect"})
    )
    .is_err());
    assert_eq!(fs::read_dir(&legacy)?.count(), 0);
    create_workspace(&mut c, &base.0, "My workspace")?;
    let selected = root(&c)?;
    assert!(state(&c)?["spaces"].as_array().unwrap().is_empty());
    let project = dispatch(&mut c, "create", json!({"name":"Essays","kind":"proiect"}))?;
    for folder in [
        "Library",
        "Materials",
        "Context",
        "Curriculum",
        "Planner",
        "Conversations",
    ] {
        assert!(selected.join("Essays").join(folder).is_dir());
    }
    assert_eq!(fs::read_dir(selected.join("Essays"))?.count(), 6);
    assert!(create_workspace(&mut c, &base.0, "My workspace").is_err());
    drop(c);
    let mut c = open(&db)?;
    assert_eq!(state(&c)?["spaces"][0]["id"], project);
    fs::rename(&selected, base.0.join("Temporarily offline"))?;
    assert_eq!(state(&c)?["missingRoot"], true);
    assert!(state(&c)?["spaces"].as_array().unwrap().is_empty());
    create_workspace(&mut c, &base.0, "Replacement")?;
    assert_ne!(root(&c)?, selected);
    fs::rename(base.0.join("Temporarily offline"), &selected)?;
    initialize(&mut c, &selected)?;
    assert_eq!(state(&c)?["spaces"][0]["id"], project);
    Ok(())
}

#[test]
fn nested_workspace_selection_preserves_the_active_workspace() -> Result<()> {
    let base = Fixture(std::env::temp_dir().join(id()));
    fs::create_dir(&base.0)?;
    let db = base.0.join("library.sqlite");
    let mut c = open(&db)?;
    migrate(&mut c)?;
    create_workspace(&mut c, &base.0, "One")?;
    let first = root(&c)?;
    let subfolder = first.join("A folder");
    fs::create_dir(&subfolder)?;
    // Earlier confirmed selections only saved the active root and its directory identity.
    c.execute("DELETE FROM settings WHERE key GLOB 'workspaceRoot:*'", [])?;
    create_workspace(&mut c, &base.0, "Two")?;
    let second = root(&c)?;
    drop(c);
    let mut c = open(&db)?;
    for rejected in [&subfolder, &base.0] {
        assert_eq!(
            initialize(&mut c, rejected).unwrap_err().to_string(),
            "error.workspaceOverlap"
        );
        assert_eq!(root(&c)?, second);
    }
    assert_eq!(
        create_workspace(&mut c, &subfolder, "Nested")
            .unwrap_err()
            .to_string(),
        "error.workspaceOverlap"
    );
    assert!(!subfolder.join("Nested").exists());
    initialize(&mut c, &first)?;
    assert_eq!(root(&c)?, first);
    Ok(())
}

#[test]
fn moved_workspace_preserves_project_and_document_identity() -> Result<()> {
    let base = Fixture(std::env::temp_dir().join(id()));
    fs::create_dir(&base.0)?;
    let db = base.0.join("library.sqlite");
    let mut c = open(&db)?;
    migrate(&mut c)?;
    create_workspace(&mut c, &base.0, "Original")?;
    let old = root(&c)?;
    let project = dispatch(&mut c, "create", json!({"name":"Biology","kind":"proiect"}))?;
    dispatch(
        &mut c,
        "context",
        json!({"space":project,"instructions":"","memory":"first workspace"}),
    )?;
    fs::write(old.join("Biology/Library/Cells.md"), "Cells")?;
    scan(&mut c)?;
    let document = dispatch(&mut c, "next", json!({}))?["id"].clone();
    assert!(document.is_string());
    let renamed = base.0.join("Renamed");
    fs::rename(&old, &renamed)?;
    fs::create_dir(&old)?;
    fs::create_dir(old.join("Biology"))?;
    drop(c);
    let mut c = open(&db)?;
    assert_eq!(state(&c)?["missingRoot"], true);
    initialize(&mut c, &old)?;
    let overview = dispatch(&mut c, "overview", json!({"now":"2026-01-01"}))?;
    assert_eq!(overview["counts"], json!([]));
    assert_eq!(overview["activity"], json!([]));
    scan(&mut c)?;
    let other_project = state(&c)?["spaces"][0].clone();
    assert_ne!(other_project["id"], project);
    assert_eq!(other_project["memory"], "");
    assert!(dispatch(&mut c, "list", json!({"space":project})).is_err());

    initialize(&mut c, &renamed)?;
    assert_eq!(state(&c)?["spaces"][0]["id"], project);
    assert_eq!(state(&c)?["spaces"][0]["memory"], "first workspace");
    assert_eq!(bytes(&c, document.as_str().unwrap())?, b"Cells");
    scan(&mut c)?;
    assert_eq!(
        dispatch(&mut c, "list", json!({"space":project}))?["docs"][0]["id"],
        document
    );
    assert_eq!(state(&c)?["spaces"].as_array().unwrap().len(), 1);
    initialize(&mut c, &old)?;
    assert_eq!(state(&c)?["spaces"][0]["id"], other_project["id"]);
    Ok(())
}

#[test]
fn appearance_is_global_optional_and_validated() -> Result<()> {
    let path = Fixture(std::env::temp_dir().join(id()));
    fs::create_dir(&path.0)?;
    let db = path.0.join("existing.sqlite");
    let mut c = open(&db)?;
    migrate(&mut c)?;
    c.execute(
        "INSERT OR REPLACE INTO settings VALUES('language','ro-RO')",
        [],
    )?;
    assert_eq!(
        dispatch(&mut c, "appearance", json!({}))?,
        serde_json::Value::Null
    );
    let valid = json!({"theme":"forest","accent":"blue","motion":"subtle","system":true,"reduce":false,"dark":"nord","light":"paper"});
    dispatch(&mut c, "setAppearance", json!({"value":valid}))?;
    drop(c);
    let mut c = open(&db)?;
    for (field, invalid) in [
        ("theme", json!("unknown")),
        ("light", json!("oled")),
        ("motion", json!("fast")),
        ("system", json!("yes")),
    ] {
        let mut bad = valid.clone();
        bad[field] = invalid;
        assert!(dispatch(&mut c, "setAppearance", json!({"value":bad})).is_err());
    }
    assert_eq!(dispatch(&mut c, "appearance", json!({}))?, valid);
    assert_eq!(preference(&c, "language", "")?, "ro-RO");
    assert!(root(&c).is_err());
    Ok(())
}

#[test]
#[ignore = "Creates the private Windows desktop regression fixture"]
fn prepare_desktop_workspace() -> Result<()> {
    let path =
        std::path::PathBuf::from(std::env::var_os("MARGIN_FIXTURE_DIR").ok_or("missing fixture")?)
            .canonicalize()?;
    if path.parent() != Some(std::env::temp_dir().canonicalize()?.as_path())
        || !path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .starts_with("margin-check-")
        || fs::read_dir(&path)?.next().is_some()
    {
        return Err("expected an empty temporary test profile".into());
    }
    let mut c = open(&path.join("library.sqlite"))?;
    migrate(&mut c)?;
    create_workspace(&mut c, &path, "Academic")
}
