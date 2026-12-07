# Margin

Margin is a local-first academic workspace for Windows. On first launch, choose **New workspace**, give it a name and select its parent folder. Choose **New project** to add a project inside it. Each project has Library, Materials, Context, Curriculum, Planner and Conversations folders. To reuse an earlier library, choose **Open existing workspace**. Margin keeps its folder layout. Add documents through File Explorer. Indexing and English or Romanian OCR run on your PC.

Each project has its own materials, curriculum, planner, conversation notes and memory. Materials can cite passages from indexed documents and export to PDF or DOCX. English and Romanian interfaces are available. AI is disconnected.

## Appearance

Open **Settings → Appearance** to change the theme, accent and motion. Matte Black is the default. Follow System lets you choose separate light and dark themes. Preferences apply across all workspaces. Reset appearance restores the defaults.

Choose **Vice City** for a deep plum workspace, a teal sidebar and a pink selection indicator. The **Refined** motion setting moves the underline between project tabs. Choose **Subtle** or **Off** for an immediate selection change.

## How to install Margin on Windows

The latest stable release is v0.1.6. To try the 0.2.0 development series, download the Windows ZIP from the [alpha.1 prerelease](https://github.com/ATHQsc/margin-development/releases/tag/v0.2.0-alpha.1). The alpha includes the workspace reliability fixes from v0.1.7-rc.1. Fresh-PC verification is pending. The [clean Windows checklist](https://github.com/ATHQsc/margin-development/blob/v0.2.0-alpha.1/instructions.txt) covers both the portable executable and building from source.

Download the Windows x64 ZIP from the release, extract it, and open **Margin.exe**. Microsoft Edge WebView2 Runtime is required. The executable runs directly from the extracted folder. The SQLite database stays in your Windows user profile.

**Build your own executable.** Extract the complete source ZIP or clone the repository. Double-click **builder.bat** in the folder containing `package.json`. It checks Node.js and npm, Rust, Microsoft C++ Build Tools, the Windows SDK and WebView2. It names each missing prerequisite and asks before downloading it. Windows may also ask for administrator approval. If prompted to restart, run the builder again afterward.

The builder uses cached project dependencies first and asks before fetching missing npm or Cargo packages. When it finishes, open **Windows\Margin.exe**. Keep the Windows folder together. To check prerequisites without installing or building anything, run `builder.bat -CheckOnly`.

## Running from source

From the Development/Releases/v0.2.0-alpha.1 folder on Windows with the prerequisites in [instructions.txt](https://github.com/ATHQsc/margin-development/blob/v0.2.0-alpha.1/instructions.txt):

```powershell
npm ci
npm run tauri dev
```

[Latest release](https://github.com/ATHQsc/margin-development/releases/latest) · [Changelog](CHANGELOG.md) · [MIT license](https://github.com/ATHQsc/margin-development/blob/v0.2.0-alpha.1/LICENSE)

Architecture, measured performance and future milestones are recorded in [ARCHITECTURE.md](ARCHITECTURE.md), [BENCHMARKS.md](BENCHMARKS.md) and [ROADMAP.md](ROADMAP.md).

## Contributions

MarginDevelopment maintains Margin and supplied its folded-book artwork. OpenAI Codex contributed code, Windows build tooling, automated tests and release documentation.
