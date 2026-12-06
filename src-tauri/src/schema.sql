CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS spaces(id TEXT PRIMARY KEY, root TEXT NOT NULL, fid TEXT NOT NULL, path TEXT NOT NULL, name TEXT NOT NULL, kind TEXT DEFAULT 'materie', pos INTEGER NOT NULL, archived INTEGER DEFAULT 0, removed INTEGER DEFAULT 0, instructions TEXT DEFAULT '', memory TEXT DEFAULT '', UNIQUE(root,fid));
CREATE TABLE IF NOT EXISTS docs(id TEXT PRIMARY KEY, space TEXT NOT NULL REFERENCES spaces(id), fid TEXT NOT NULL, path TEXT NOT NULL, stamp TEXT NOT NULL, hash TEXT DEFAULT '', state TEXT DEFAULT 'pending', error TEXT DEFAULT '', seen TEXT NOT NULL, UNIQUE(space,fid));
CREATE INDEX IF NOT EXISTS docs_scope ON docs(space,state);
CREATE VIRTUAL TABLE IF NOT EXISTS pages USING fts5(hash UNINDEXED,anchor UNINDEXED,body,confidence UNINDEXED, tokenize='unicode61 remove_diacritics 2');
CREATE TABLE IF NOT EXISTS entries(id TEXT PRIMARY KEY,space TEXT NOT NULL REFERENCES spaces(id),kind TEXT NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL, updated TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS revisions(id INTEGER PRIMARY KEY,entry TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,title TEXT,body TEXT,saved TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS evidence(entry TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,doc TEXT NOT NULL,hash TEXT NOT NULL,anchor TEXT NOT NULL,path TEXT NOT NULL,quote TEXT NOT NULL,PRIMARY KEY(entry,doc,hash,anchor));
CREATE TABLE IF NOT EXISTS activity(seq INTEGER PRIMARY KEY,space TEXT NOT NULL,doc TEXT NOT NULL,path TEXT NOT NULL,event TEXT NOT NULL,at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TRIGGER IF NOT EXISTS document_added AFTER INSERT ON docs BEGIN
 INSERT INTO activity(space,doc,path,event) VALUES(new.space,new.id,new.path,'Fișier detectat');
END;
CREATE TRIGGER IF NOT EXISTS document_changed AFTER UPDATE ON docs WHEN old.state<>new.state OR old.path<>new.path BEGIN
 INSERT INTO activity(space,doc,path,event) VALUES(new.space,new.id,new.path,CASE WHEN old.path<>new.path THEN 'Locație actualizată' WHEN new.state='ready' THEN 'Indexare finalizată' WHEN new.state='error' THEN 'Indexare întreruptă' WHEN new.state='missing' THEN 'Fișier indisponibil' ELSE 'Reindexare programată' END);
END;

CREATE TABLE IF NOT EXISTS folder_roles(space TEXT NOT NULL REFERENCES spaces(id),role TEXT NOT NULL,fid TEXT NOT NULL,PRIMARY KEY(space,role));
