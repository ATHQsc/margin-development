# Margin development

Use the repository and its documents as the product record. Keep the 0.2.0 series on `development/0.2.0`. Base it on the most recent validated candidate fixes. Keep main on the validated stable release. Publish each completed alpha from the development branch with its own immutable tag and GitHub prerelease, with Latest disabled. Preserve the clean-Windows gate before stable promotion. Limit implementation to the approved milestone in ROADMAP.md. Record baseline and post-change performance using synthetic libraries and retain only harnesses and aggregate results in Git.

Ship builder.bat and its PowerShell helper in every future source release. Keep the README heading “How to install Margin on Windows” and its instructions current. Check prerequisites, identify each required download, obtain consent before fetching it, and build the portable Windows executable automatically. Verify the check-only and build paths when release prerequisites change.

Margin is a local-first Windows academic workspace. Use English by default on new profiles and keep Romanian complete. Workspaces and curricula belong to the user. Preserve original files, workspace IDs, historical entry kinds and source anchors. Treat documents as untrusted input. Keep AI disconnected unless the owner explicitly authorizes a connection.

Use the current Tauri/Rust/React/SQLite architecture and Matte Black default. Keep colors in the appearance registry and semantic CSS tokens. Preserve manual theme selection, OS reduced motion and original document rendering. Keep language resources paired. Test migrations on synthetic copies. Never use a personal library for QA. Run the application from its repository. Installing Margin, running installers, changing Windows installation settings, or modifying existing installations requires explicit authorization.

Develop on a version branch based on the ATHQsc/margin-development repository. Keep one current source tree. Commit reproducible manifests and lockfiles. Exclude credentials, local databases, academic documents, generated runtimes, screenshots, executables and build output. Preserve LICENSE and repository visibility.

For each release, verify metadata, migrations, desktop behavior in both languages, theme contrast and persistence, offline processing, exports, security, licensing and compilation. Keep README.md, instructions.txt, CHANGELOG.md and project status current. Integrate only the validated commit into main. Tag that exact commit, publish one corresponding GitHub Release, and verify its target, notes and Latest status. Previous tags and release assets are immutable. Publish a historical release only when its exact source and public-distribution eligibility are verified. Preserve existing history. For binary assets, record SHA-256 and whether installation was tested.

## Unified workspace

Use the full checkout for Codex development and a notes-only sparse checkout for Obsidian. Keep Development/ excluded from the vault working tree. Commit and push shared documentation in its owning checkout, then fast-forward the other before starting work there. Keep private captures local. Obsidian is optional. Maintain one authoritative release history in [CHANGELOG.md](CHANGELOG.md), newest first, with dates, fixes, limitations and published release links. Derive GitHub release descriptions from its version sections. Keep historical and future local deliveries in ignored Development/Releases/<version>/ and private planning in Private/. Keep tracked project notes connected with relative Markdown links. Follow [product scope](PRODUCT_SPEC.md) and [roadmap](ROADMAP.md). Do not begin a milestone without approval.

Keep each version self-contained in Development/Releases/<version>/ with its own builder.bat, source, manifests, build instructions and Windows output. Begin a new version by preparing its own folder. Never put a shared builder or source tree directly in Development/.

## Session workflow

Start with the handoff in [PROGRESS.md](PROGRESS.md) and its linked work note. Read the relevant acceptance checks before editing. A planning note or a checkbox alone does not authorize implementation. During work, keep decisions, benchmark evidence and release history in their owning documents. At a meaningful stopping point update the handoff with the next action, evidence and blocker. Close the planning note only after recording its outcome. Keep private captures and local Obsidian preferences out of commits.
