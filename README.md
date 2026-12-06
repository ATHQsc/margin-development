# Margin

A local-first Windows application for organizing study materials, notes and documents by subject or project.

## Features

- Custom workspaces with automatic folder creation
- Local document indexing and full-text search
- Persistent workspace context
- Material editor with PDF and DOCX export
- Custom curriculum and study planning
- Optional AI assistance (in development)

Files are stored locally by default. AI integration is optional.

## Usage

1. Select a directory for your library.
2. Create a workspace.
3. Add files to its folders using File Explorer.
4. Browse and search your documents in Margin.

## Development

Built with Tauri 2, Rust, React, TypeScript and SQLite.

Requires Node.js LTS, Rust, Microsoft C++ Build Tools, Windows SDK and WebView2.

Once the source is uploaded:

```sh
npm install
npm run tauri dev
```

Build the Windows installer:

```sh
npm run tauri build
```

## Status

Early development. Source code and installers are not yet available in this repository. Features and build instructions may change.

## License

[MIT](LICENSE)
