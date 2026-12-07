# Margin

Margin is a local-first academic workspace for Windows. On first launch users create a named workspace in a chosen parent folder, or explicitly open an existing workspace. Each new project gets six folders matching the navigation tabs in the current language: Library, Materials, Context, Curriculum, Planner and Conversations. Earlier libraries and project structures can be reopened in place.

Projects have independent instructions, memory, document libraries, curriculum, conversations and export settings. Renaming and moving a workspace preserves references. Removing a workspace requires confirmation and leaves original files on disk. File changes are reconciled on startup and during use.

English is the default for new profiles. Existing v1 profiles start in Romanian. Changing language affects presentation and future workspace folders. User content retains its language. AI response language defaults to automatic. AI is optional and disconnected in this release.

Material editing, PDF/DOCX export, OCR, indexing, search, backups and curriculum import run locally. Documents can support curriculum coverage; mastery requires recorded assessment. Development and release policies are maintained in AGENTS.md.

Appearance is global. Users choose among nine themes, restrained accents and three motion modes, or follow system appearance. The default is Matte Black with Refined motion. System reduced motion takes precedence. Styling applies to the viewer around the original document.

## 0.2.0 foundation

Margin is evolving into a local-first knowledge workspace. Alpha.1 covers internal separation, bounded bilingual offline OCR, document processing, scoped FTS5 search, synthetic performance tests and a reproducible Windows x64 portable build. Existing workspace, document, entry and citation identities must survive the transition. Preserve Context draft protection, asynchronous ordering, daily backup recovery and keyboard command navigation from 0.1.7-rc.1. External AI access remains disconnected. Subsequent product increments are defined in ROADMAP.md.

Optional external AI integration belongs to the Margin MCP Bridge milestone. Margin will not provide a built-in chatbot. See [architecture](ARCHITECTURE.md) and [interaction standards](DESIGN_SYSTEM.md).
