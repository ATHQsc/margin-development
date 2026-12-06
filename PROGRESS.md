# v0.1.3 verification

A temporary Windows profile exercised first launch, native folder selection, an empty workspace, English and Romanian projects and their six tab folders. The WebView2 test also verified PDF and DOCX exports, OCR and indexing, search, backups, restart persistence and recovery after a workspace became unavailable. Restoring the original folder recovered the project's saved memory. Inspected screenshots of setup and the project library.

All 11 Rust tests passed, including legacy migration, single-volume root renames, replacement-folder isolation, original document IDs, nested folder protection and read-only discovery. The four frontend tests passed. A separate headless Edge regression test drives the built interface with a controlled picker response. Two submissions before a render invoked a single picker. Cancelling and waiting, or encountering an access error and waiting, left the picker closed. An explicit retry succeeded.

On an isolated Windows desktop, the interaction audit checked draft cancellation and discard, keyboard focus, sidebar accessibility, reduced motion at three viewport sizes and live search after an edit. It reused an existing synthetic project without opening the picker. npm audit reported zero advisories.

Built the debug and optimized Windows executables. The release executable reports product Margin, version 0.1.3 and publisher MarginDevelopment. All desktop tests used synthetic libraries. The application was not installed. The GitHub release distributes source. The local executable contains compiler paths specific to the build machine and stays in the local Windows package.

# v0.1.2 verification

Validated on 64-bit Windows with Node 26.14, Rust 1.100.1, MSVC and WebView2. Reinstalled project packages from the lockfile with npm ci. Launched npm run tauri dev with a temporary profile and verified the initial English workspace view. Built debug and optimized production executables without bundling or installation.

Eight Rust tests passed. Coverage includes automatic folder creation in both languages, reconciliation, filesystem conflicts, reference integrity across moves, backups, reopening a migrated v1 database, stable document IDs and search, empty curricula on creation, archive and reorder operations, independent preferences and preservation of originals.

Four frontend tests passed, including translation catalog parity, message resolution, document validation and preservation of Unicode text. Both suites in scripts/desktop-check.mjs passed against the debug executable. They exercise the actual WebView2 interface, OCR, file discovery and editing, live search, duplicate suppression, PDF/DOCX export and re-indexing of Romanian text, backups, language switching, restart persistence and keyboard focus. Inspected English and Romanian library screenshots. The interaction test checks three viewport sizes and reduced motion.

The source audit covered staged files, remote history, credential patterns, personal paths, database and document files, and repository exclusions. npm audit reported zero advisories. Build scripts regenerated notices from the dependency graph and packaged web assets. The release executable reports product Margin, version 0.1.2 and publisher MarginDevelopment.

Distribution is source-only. Installer execution, Windows reboot and testing against a personal library were outside the validation environment. Migration was exercised with a copy of a synthetic v1 database. AI stayed disconnected. Earlier local development snapshots include personalized requirements and are excluded from release history.
