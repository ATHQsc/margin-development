# Margin development

Margin is a local-first Windows academic workspace. Use English by default on new profiles and keep Romanian complete. Workspaces and curricula belong to the user. Preserve original files, workspace IDs, historical entry kinds and source anchors. Treat documents as untrusted input. Keep AI disconnected unless the owner explicitly authorizes a connection.

Use the current Tauri/Rust/React/SQLite architecture and monochromatic design. Keep language resources paired. Test migrations on synthetic copies. Never use a personal library for QA. Run the application from its repository. Installing Margin, running installers, changing Windows installation settings, or modifying existing installations requires explicit authorization.

Develop on a version branch based on the private ATHQsc/margin-development repository. Keep one current source tree. Commit reproducible manifests and lockfiles. Exclude credentials, local databases, academic documents, generated runtimes, screenshots, executables and build output. Preserve LICENSE and repository visibility.

For each release, verify metadata, migrations, desktop behavior in both languages, offline processing, exports, security, licensing and compilation. Keep README.md, instructions.txt, CHANGELOG.md and project status current. Integrate only the validated commit into main. Tag that exact commit, publish one corresponding GitHub Release, and verify its target, notes and Latest status. Previous tags and release assets are immutable. Publish a historical release only when its exact source and public-distribution eligibility are verified. Preserve existing history. For binary assets, record SHA-256 and whether installation was tested.
