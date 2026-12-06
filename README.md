# Margin

**Your knowledge. Your workspace.**

A minimalist, local-first, file-driven academic workspace designed to turn your documents into organized, searchable and AI-assisted knowledge.

**Drop your files. Margin handles the rest.**

---

## Overview

Margin is a Windows desktop application designed for students, researchers and independent learners who want to spend less time organizing information and more time understanding it.

Instead of manually uploading documents, managing disconnected conversations and repeatedly providing context to AI assistants, Margin aims to bring your academic materials into a single, persistent workspace.

Your files remain the foundation of your knowledge.

No predefined curriculum. No mandatory organizational system. No unnecessary complexity.

## Core philosophy

- **Local-first:** your academic library belongs on your device.
- **File-driven:** adding documents should be enough to start working.
- **Context-aware:** each workspace maintains its own academic context.
- **Minimalist:** the interface should support your work, not distract from it.
- **User-controlled:** you decide how your knowledge is organized and when external AI services are used.

## Features

| Feature | Description |
| --- | --- |
| Custom workspaces | Organize knowledge around subjects, courses or personal learning projects. |
| Automatic folder management | Prepare a structured academic directory when creating a workspace. |
| Document indexing | Detect, process and index documents in your local library. |
| Full-text search | Find relevant information across indexed materials. |
| Persistent workspace memory | Maintain independent academic context for each workspace. |
| Document library | Keep original files accessible and organized. |
| Material editor | Create and edit notes and study materials. |
| Document export | Export materials to PDF and DOCX. |
| Curriculum management | Define your own academic requirements and learning objectives. |
| Offline functionality | Access and manage local knowledge without relying on AI services. |
| AI assistance | Optional, context-aware assistance through supported AI integrations. |

This table describes the product's intended scope. Margin is in early development, and not every capability is available in a released build. Official AI integration, universal workspace setup and automated document processing are still being validated or refined.

## How it works

The intended workflow is simple:

1. Select a local directory for your academic library.
2. Create a workspace for any subject or learning project.
3. Margin automatically prepares its folder structure.
4. Add documents directly through Windows File Explorer.
5. Margin detects, processes and indexes your materials.
6. Access your organized knowledge through the application.

When a supported AI provider is configured, relevant document content can also be used to provide context-aware academic assistance.

Your original documents remain under your control.

## Your workspace, your rules

Margin is designed to be independent of any particular educational system, examination, curriculum or institution.

It can be used for high school, university, examination preparation, independent learning, research, technical documentation and personal knowledge management.

Each workspace can have its own materials, instructions, academic context and learning objectives.

## Design

Margin follows a restrained, monochromatic design philosophy. Its matte-black interface prioritizes readability, typography, consistency and efficient navigation.

No unnecessary visual effects. No overwhelming dashboards. No decorative distractions.

Just your knowledge, organized.

## Privacy and data ownership

Margin is designed around local ownership and user control:

- Academic documents and workspace data stay local by default.
- External AI processing is optional and requires user authorization.
- Original documents are preserved by default.
- No separate database server is required by the intended architecture.

When an external AI provider is enabled, relevant information may be transmitted to that provider under its applicable privacy policies and terms.

Margin does not provide unlimited access to third-party AI services. Provider eligibility, authentication, usage limits and potential costs depend on the selected integration. A ChatGPT subscription does not automatically grant API access.

## Installation

### Windows

When a downloadable build becomes available:

1. Open the [Releases](../../releases) section of this repository.
2. Download the Windows installer.
3. Install and launch Margin.
4. Select a directory for your academic library.
5. Create your first workspace.

Development tools are intended to be required only when building from source, not for ordinary use of the packaged application.

## Technology stack

The selected development stack is:

| Technology | Purpose |
| --- | --- |
| Tauri 2 | Desktop application framework |
| Rust | Native backend and local processing |
| React | User interface |
| TypeScript | Frontend application logic |
| Vite | Development and build tooling |
| Tailwind CSS | Styling and design system |
| SQLite | Persistent local storage |
| SQLite FTS5 | Full-text document indexing |
| WebView2 | Windows interface rendering |

The architecture prioritizes performance, maintainability, privacy and low resource consumption.

## Building from source

Source code is not yet available in this repository. The following instructions describe the planned development workflow once it is uploaded.

### Prerequisites

- Windows
- Node.js LTS and npm
- Rust and Cargo
- Microsoft C++ Build Tools
- Windows SDK
- Microsoft Edge WebView2 Runtime
- Git

### Development

After cloning the repository, open the project directory and run:

```bash
npm install
npm run tauri dev
```

### Production build

```bash
npm run tauri build
```

Windows installation packages are generated by the Tauri build process. Exact build requirements and commands will be verified against the source before release.

## Development roadmap

### Foundation

The local development build has reported successful tests for document indexing, diacritic-insensitive search, persistent workspace memory, and PDF and DOCX export. These results have not yet been independently verified against the source in this repository.

- [ ] Universal workspace configuration
- [ ] Migration and clean-install validation
- [ ] Public distribution readiness

### Knowledge engine

- [ ] Improved document extraction and OCR
- [ ] Semantic knowledge retrieval
- [ ] Advanced source referencing
- [ ] Improved document relationships

### Artificial intelligence

- [ ] Validated official AI provider integration
- [ ] Context-aware academic assistance
- [ ] Automated academic material generation
- [ ] Advanced workspace memory
- [ ] Configurable AI providers

### Learning experience

- [ ] Advanced study planning
- [ ] Active recall and flashcards
- [ ] Spaced repetition
- [ ] Custom assessments
- [ ] Learning progress analytics

### Accessibility and distribution

- [ ] Multilingual interface
- [ ] Accessibility improvements
- [ ] Automated release pipeline
- [ ] Additional platform support

The roadmap reflects the project's intended direction and may evolve throughout development.

## Project status

**Early development — pre-1.0**

Margin began as a personal academic preparation tool and is evolving into a universal academic workspace. The current priority is establishing a reliable, flexible and maintainable foundation before expanding functionality.

Early releases may contain bugs, incomplete features or breaking changes.

## Contributing

Feedback, bug reports and feature suggestions are welcome when the repository opens for public development.

When proposing changes, consider Margin's core principles: simplicity, user control, privacy, local functionality, maintainability and visual consistency.

## License

Margin is licensed under the [MIT License](LICENSE). Third-party dependencies and assets remain subject to their respective licenses.

---

**margin.**

Less organizing. More understanding.
