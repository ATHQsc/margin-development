# Changelog

## 0.2.0-alpha.1 · Architecture & Performance

2026-12-07 UTC · [GitHub Release](https://github.com/ATHQsc/margin-development/releases/tag/v0.2.0-alpha.1)

- Scanned PDFs reuse one offline English/Romanian OCR engine across their pages. The engine is released after each document or interrupted job.
- Background indexing yields between files and batches document-list refreshes. Editing project Context reuses the existing sorted document list.
- Separated the reader, entry editor, navigation, library search and indexing loop. Scoped FTS5 search and Windows file validation have dedicated backend modules. Hash checks stream through validated handles.
- Added reproducible desktop, OCR and mixed-library benchmarks through 5,000 documents. Existing schema 2 libraries open directly. See BENCHMARKS.md for timings and limitations.

## 0.1.7-rc.1

2026-12-07 UTC · [GitHub Release](https://github.com/ATHQsc/margin-development/releases/tag/v0.1.7-rc.1)

- Context asks before discarding edited instructions or memory. A failed save keeps the draft available for retry.
- Library searches inside the selected folder and its descendants. Switch to the entire project or back to the folder without retyping the query. A delayed refresh can no longer replace newer results.
- Use the Up and Down arrow keys to select command palette results, Enter to activate them and Escape to return focus.
- Daily database backups also run across midnight or after waking while Margin is open. Concurrent instances share the daily backup.

## 0.1.6

2026-12-06 UTC · [GitHub Release](https://github.com/ATHQsc/margin-development/releases/tag/v0.1.6)

- Added Vice City, a dark plum and teal theme with a sunset-pink accent, to both languages and Follow System.
- The project tab underline tracks selection during rapid switches. Content changes leave the project heading and tabs in place. Command search takes keyboard focus immediately and keeps its input in place as results shrink or expand.
- Simplified the status bar and command list, grouped the nine theme previews in three columns, and shortened dialog and sidebar transitions. Off and Windows reduced motion disable nonessential movement.

## 0.1.5

2026-12-06 UTC · [GitHub Release](https://github.com/ATHQsc/margin-development/releases/tag/v0.1.5)

- Added the Windows builder with prerequisite checks and explicit download consent. Offline build errors report their cause before any download is offered.
- Applied the folded-book artwork to the Windows executable and application sidebar.

## 0.1.4 — Appearance & Motion Update

2026-12-06 UTC · [GitHub Release](https://github.com/ATHQsc/margin-development/releases/tag/v0.1.4)

- Added eight built-in themes with live previews, six optional accent presets, separate light and dark system themes and a global appearance reset.
- Added Off, Subtle and Refined motion. Windows reduced motion takes precedence. Manual themes survive system appearance changes and app restarts.
- Updated dialog, sidebar, tab, focus and press feedback. Library rows and the footer distinguish queued files, extraction, OCR, completion and errors.
- Existing libraries keep their settings and indexes. Document pages and images retain their original colors.

## 0.1.3

2026-12-06 UTC · [GitHub Release](https://github.com/ATHQsc/margin-development/releases/tag/v0.1.3)

- First launch asks where to create a named workspace, including on upgrade from 0.1.2. Existing libraries can be explicitly reopened.
- Added separate workspace and project creation. A new project opens immediately with six folders named for its tabs. Exports go to Materials.
- Workspace selection opens one Windows picker per request. Cancelling returns to setup and an error allows a manual retry.
- An unavailable workspace returns to setup instead of repeatedly attempting to scan its old path.
- Reopening a renamed workspace on the same drive retains project memory and document IDs. A different folder at the former path opens separately.
- Opening a workspace indexes existing project folders in place. Margin checks for nested workspaces before selecting a folder.

## 0.1.2

2026-12-06 UTC · [GitHub Release](https://github.com/ATHQsc/margin-development/releases/tag/v0.1.2)

- Introduces Margin and removes automatic subject and curriculum presets.
- Creates generic workspace folders in English or Romanian and tracks their roles independently of the interface language.
- Adds persistent interface and AI response language settings and per-workspace export preferences.
- Migrates existing libraries in place with Romanian selected initially. Existing workspace records, files, search indexes and conversations are retained.
- Keeps source-based development separate from installed application data. External AI remains disconnected.

## 0.1.1

2026-12-05 · Local BAC Studio release. Improved draft protection, navigation, indexing and search. No corresponding GitHub Release.

## 0.1.0

2026-12-05 · Initial local BAC Studio Windows build with offline document processing. AI disconnected. No corresponding GitHub Release.
