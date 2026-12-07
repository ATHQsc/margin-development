# Development progress

## Session handoff

**Pick up here:** [Library 2.0 kickoff](Library%202.0%20kickoff.md). Start with what should happen when two projects contain the same PDF and the student favorites one copy.

**Evidence:** The [alpha.1 measurements](BENCHMARKS.md) include a 5,000-document fixture for comparing Library interactions.

**Waiting on:** approval of the alpha.2 scope. Update this block at the end of a session with the next concrete action, evidence and any dependency.

## 0.2.0-alpha.1

The alpha starts from v0.1.7-rc.1 on development/0.2.0. Schema 2, the application identifier, appearance preferences and source-anchor formats are preserved. No new runtime or dependency was added. FTS5 search, file handling, editor rendering, scoped OCR and background work now have independent boundaries described in ARCHITECTURE.md.

The native regression suites covered first run, cancellation, six folders, both languages, all nine themes, reduced motion, command keyboard behavior, draft protection across restart, missing-root recovery, backup, offline OCR and PDF/DOCX round trips. Twelve frontend tests and fourteen regular Rust tests passed. The two ignored Rust entry points were run separately for fixture setup and 100/1,000/5,000-document stress testing. The npm audit found zero known vulnerabilities. Rust dependency versions are identical to the candidate lockfile.

One intermediate OCR implementation worked in Edge and failed in native WebView2. The delivered design uses a directly owned Tesseract worker. Native testing verified the PNG reached ready status alongside all 32 text documents. The Edge benchmark checked exact bilingual text, damaged-image recovery and worker termination counts. BENCHMARKS.md contains measurements and reproduction commands.

The Windows builder completed its check-only and full cached-build paths. The six-file portable ZIP was verified against its build output, including both notices and the executable checksum. A controlled editor regression test verified that a delayed save cannot assign the earlier material ID to a newly opened draft.

Future sessions should start with the tagged source and ROADMAP.md. Large list mounting, startup variance and clean Windows validation remain open. The clean-machine executable and source-builder test remains a stable-release gate. Alpha.2 requires its own approved scope.

## v0.1.7-rc.1 verification

The candidate passed 14 Rust tests and seven frontend tests on the Windows development PC. A separate Rust fixture creates isolated databases for native desktop checks. Search testing placed duplicate documents and more than 50 matches outside the selected folder. Backup testing covered local midnight and concurrent wakeups.

Native WebView2 checks passed for bilingual first run, picker cancellation and retry, command palette keyboard navigation, draft discard and save across restart, offline OCR, PDF/DOCX round trips, backup, missing-workspace recovery and all nine themes. Under indexing, the appearance test measured a 16.8 ms 95th-percentile frame interval on this machine. A controlled Edge test reversed two pending document reads, switched search scope and forced a Context save failure. The builder prerequisite and download-consent checks passed. The npm audit reported zero known vulnerabilities.

Release gate: run the tagged Windows ZIP and source builder on a clean Windows x64 machine using the checklist in instructions.txt. Record the Windows build, WebView2 state and result before promoting the candidate. A clean Windows environment was unavailable here. The stable release is v0.1.6.

## v0.1.6 verification

Seven frontend tests and twelve Rust tests passed. Windows WebView2 checks covered all nine themes, localized controls, setup, original preview pixels, custom accents, Follow System, reduced motion and preference persistence after a process restart. The native picker, six project folders, offline OCR, search, backup and recovery, PDF/DOCX round trips and unsaved draft checks passed using synthetic workspaces.

On the same Windows PC, 100-frame samples taken during indexing and OCR measured a 16.8 ms 95th-percentile frame interval in both baseline v0.1.5 runs and the final v0.1.6 run. Full-window captures showed that the project heading stayed fixed during a tab switch. The tab underline reached the selected tab at 160 ms in Refined and immediately with Windows reduced motion. The command field accepted the first keystroke after Ctrl+K and retained its vertical position while typing and clearing a query in both modes. Escape restored keyboard focus. Display scaling was emulated at 100%, 125% and 150%.

The Windows x64 portable build uses the existing locked dependencies. The npm audit reported zero advisories. Installation on a clean Windows image was not tested.

# v0.1.5 verification

The Windows builder produced Margin.exe using cached dependencies. Verified version 0.1.5 and compared the 32-pixel icon extracted from the executable with the approved ICO. All pixels matched. Builder tests covered consent, invalid responses, cache misses and local failures. Seven frontend tests and twelve Rust tests passed.

A temporary Windows profile exercised native picker cancellation, one explicit retry, successful workspace and project creation, all six folders, and persistence after restart. The desktop regression also passed offline OCR, PDF/DOCX export and ingestion, search, backup and recovery. Windows Sandbox and a clean VM were unavailable on the test host. First-time installation of system prerequisites on a clean Windows image remains pending.

# v0.1.4 verification

Tested on 64-bit Windows in temporary profiles. Seven frontend tests and 12 Rust tests passed. The separate Rust fixture builder was invoked explicitly for desktop tests. A populated copy of the preceding release's synthetic database retained its four project IDs, six document IDs and hashes, saved material, memory and language settings after changing appearance. No database migration or document reindex is needed.

Captured and reviewed 14 application views in each of the eight palettes, including first run, all six project tabs, reader, editor, overview, settings, command search, profile and backups. Verified English and Romanian appearance controls, radio selection, light/dark system events, manual selection, accent persistence after process restart and reset. The original test image retained its pixel values across all eight themes. Browser device metrics exercised 100%, 125% and 150% scaling without changing the Windows display configuration.

Reviewed timed dialog frames from focus on Settings through Escape and focus restoration. Windows reduced-motion emulation yielded zero dialog animations. A 100-frame WebView2 sample taken during a real OCR and indexing exercise measured 16.8 ms at the 95th percentile on the test machine. The focused text field retained its bounds and focus across OCR completion.

The desktop regression covered OCR, PDF/DOCX export and re-ingestion, source edits, search, backups, missing workspace recovery, keyboard focus, draft preservation and reduced motion. Windows UI Automation could not drive the native folder picker on the private desktop. This run used the prepared-library fixture and a headless picker lifecycle check. The native picker itself was last exercised interactively in v0.1.3. Verified the repository development command and release compilation. The installer was not executed. npm audit reported zero advisories.

The Windows x64 ZIP includes the executable, license, build checksum and third-party notices. Compared both packaged OCR models and the worker notice to the locked dependencies. Portable ZIP SHA-256: `89408a502d492d443206ee9cfb6c9e66691270ceab49110320de9fadb815accf`. Executable SHA-256: `4378f43e6bd4ac85838d42b39ec4bc400e4317f02a26be5382cdadc246cf4ae7`.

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
