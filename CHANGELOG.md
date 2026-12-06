# Changelog

## 0.1.6

- Added Vice City, a dark plum and teal theme with a sunset-pink accent, to both languages and Follow System.
- The project tab underline tracks selection during rapid switches. Content changes leave the project heading and tabs in place. Command search takes keyboard focus immediately and keeps its input in place as results shrink or expand.
- Simplified the status bar and command list, grouped the nine theme previews in three columns, and shortened dialog and sidebar transitions. Off and Windows reduced motion disable nonessential movement.

## 0.1.5

- Added the Windows builder with prerequisite checks and explicit download consent. Offline build errors report their cause before any download is offered.
- Applied the folded-book artwork to the Windows executable and application sidebar.

## 0.1.4 — Appearance & Motion Update

- Added eight built-in themes with live previews, six optional accent presets, separate light and dark system themes and a global appearance reset.
- Added Off, Subtle and Refined motion. Windows reduced motion takes precedence. Manual themes survive system appearance changes and app restarts.
- Updated dialog, sidebar, tab, focus and press feedback. Library rows and the footer distinguish queued files, extraction, OCR, completion and errors.
- Existing libraries keep their settings and indexes. Document pages and images retain their original colors.

## 0.1.3

- First launch asks where to create a named workspace, including on upgrade from 0.1.2. Existing libraries can be explicitly reopened.
- Added separate workspace and project creation. A new project opens immediately with six folders named for its tabs. Exports go to Materials.
- Workspace selection opens one Windows picker per request. Cancelling returns to setup and an error allows a manual retry.
- An unavailable workspace returns to setup instead of repeatedly attempting to scan its old path.
- Reopening a renamed workspace on the same drive retains project memory and document IDs. A different folder at the former path opens separately.
- Opening a workspace indexes existing project folders in place. Margin checks for nested workspaces before selecting a folder.

## 0.1.2

- Introduces Margin and removes automatic subject and curriculum presets.
- Creates generic workspace folders in English or Romanian and tracks their roles independently of the interface language.
- Adds persistent interface and AI response language settings and per-workspace export preferences.
- Migrates existing libraries in place with Romanian selected initially. Existing workspace records, files, search indexes and conversations are retained.
- Keeps source-based development separate from installed application data. External AI remains disconnected.
