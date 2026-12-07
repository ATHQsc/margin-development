# Margin 0.2.0 roadmap

The series follows `development/0.2.0`, starting at `v0.1.7-rc.1`. Each milestone needs its own approved scope. Prereleases carry individual tags. Stable promotion requires fresh Windows validation.

| Milestone | Depends on | Acceptance target |
|---|---|---|
| alpha.1 · Architecture & Performance | 0.1.7 RC reliability | Preserve source identities, both locales and nine themes. Measure baseline and alpha using the same fixtures, isolate OCR per document and verify the portable ZIP. |
| alpha.2 · Library 2.0 | alpha.1 | Exercise metadata, tags, favorites and recents on existing and new synthetic libraries. Verify folder scope and references after moves. |
| alpha.3 · Material Studio 2.0 | Library IDs and source anchors | Open legacy materials and revisions. Round-trip a representative academic document through the editor, PDF and DOCX fidelity tests. |
| alpha.4 · Workspace 2.0 | Library and editor boundaries | Restore project, panel and draft state by stable ID across restart and missing-file recovery. |
| alpha.5 · Knowledge Atlas | Stable workspace and citation models | Trace confirmed and inferred edges to their origin. Verify keyboard navigation and a low-GPU fallback on a representative graph. |
| alpha.6 · Margin MCP Bridge | Source retrieval and provenance | Validate an explicitly authorized external MCP client with synthetic evidence, attributable answers and a fully functional disconnected mode. |
| alpha.7 · Knowledge Intelligence | Atlas and AI retrieval | Evaluate inferred links and suggestions against a labeled dataset. Preserve manual decisions through recomputation. |
| beta.1 · Integration & Polish | All approved alphas | Run end-to-end migration, accessibility, offline, cross-feature and performance regressions. |
| rc.1 · Release Validation | Beta acceptance | Check the exact portable build and source builder on clean Windows x64, including download consent, restart and backup recovery. |
| 0.2.0 · Stable Release | Validated RC | Verify signed-off source, published artifacts, hashes and Latest status. |

Track delivery in [PROGRESS.md](PROGRESS.md) and published milestones in [CHANGELOG.md](CHANGELOG.md).
