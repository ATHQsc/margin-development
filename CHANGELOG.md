# Changelog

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
