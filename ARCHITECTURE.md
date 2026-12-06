# Architecture

React and TypeScript render the desktop interface. i18next loads bundled en/ro resources. The global SQLite settings table holds the interface locale and independent AI output preference. Workspace preferences use stable IDs. Stored entry kinds and historical source anchors retain their v1 representations.

The Tauri host confines filesystem operations to the selected library. A recursive watcher signals reconciliation, with periodic scans as fallback. Windows file identities preserve workspace and source references across same-volume renames. SQLite FTS5 indexes content by hash with diacritic-insensitive tokenization. The renderer extracts text and performs OCR with bundled assets.

Migration from schema 1 to 2 runs in a transaction. It adds folder roles and language preferences without rebuilding the document index. New libraries default to English. Backups preserve the database separately from original files. A failed migration rolls back; keep the original library and copy the database and WAL together with the app closed before recovery.

Starting in 0.1.3, the active workspace is a user-selected root folder. Store its Windows directory identity alongside its path after explicit selection. A legacy path alone, a missing folder or a different directory at that path leads to setup. Projects are grouped by the root's Windows directory identity. Reopening a renamed root on the same volume updates stored paths while preserving project and document IDs. An unrelated directory at the old path gets a separate project list. Legacy path-based project records are adopted when their directory identities match. New projects use Materials as the export folder, while older projects keep their recorded export role.
