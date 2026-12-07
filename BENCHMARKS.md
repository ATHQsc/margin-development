# Architecture and performance · alpha.1

Measured on December 7, 2026 on Windows x64 build 26300, Intel Core i5-14400F, 32 GiB RAM and Edge 158.0.4370.61. The comparison starts at v0.1.7-rc.1 (485ccdc). All sources and profiles were generated for testing. These are development-PC observations. File caches, background Windows work and CDP attachment affect timings.

## Extraction

The harness builds the actual extractor, starts fresh headless Edge, blocks external page requests and uses local runtime assets. It processes a six-page text PDF, a six-page image-only PDF alternating English and Romanian sentences, and a separate Romanian PNG, in that order, three times. It checks every OCR page against the expected text. Worker initialization includes model loading. Memory samples sum working sets of the original browser process group approximately every 100 ms. Shared pages may be counted twice, and transient peaks may be missed.

| Metric | RC | Alpha |
|---|---:|---:|
| Six scanned pages, median | 2,542 ms | 1,346 ms |
| Scanned pages per second from that median | 2.36 | 4.46 |
| Six text-layer pages, median | 125 ms | 115 ms |
| Single image, median | 479 ms | 430 ms |
| OCR engines started / terminated over three rounds | 21 / 21 | 6 / 6 |
| Median time from worker creation to initialization | 234 ms | 203 ms |
| Sampled peak working set | 566 MiB | 560 MiB |

RC scan times were 2,542 / 4,058 / 2,350 ms. Alpha took 1,375 / 1,255 / 1,346 ms. The multi-page workload avoids five model starts per PDF. Single-image recognition still starts a fresh engine. A damaged-image test followed immediately by successful Romanian OCR passed on the final implementation.

## Native desktop

The debug Windows executable embeds the built frontend. The native harness uses a synthetic database and a dedicated WebView2 profile. Time runs from process launch until the first actionable New project control is visible over CDP. The second launch reuses the profile. These are one fresh-profile and one reused-profile launch per build, with warm OS caches. A true cold boot and stable startup distribution remain unmeasured.

| Metric | RC | Alpha |
|---|---:|---:|
| Fresh-profile / reused-profile launch | 685 / 526 ms | 1,442 / 825 ms |
| Idle summed working set, fresh / reused | 347 / 338 MiB | 337 / 338 MiB |
| 32 distinct text files + one image, write to all 33 indexed in the UI | 6,785 ms | 3,842 ms |
| Sampled processing peak, host + WebView2 | 498 MiB | 459 MiB |
| p95 frame interval, 100 animation frames during background work | 16.8 ms | 16.7 ms |

An independent alpha repeat measured 542 / 495 ms at launch, 341 / 339 MiB idle, 3,734 ms to index, and a 502 MiB sampled processing peak. Startup and peak memory varied in both directions relative to the single RC run. Repeat on a clean machine before drawing conclusions about either. Working sets are sampled through CDP process IDs and Windows Get-Process. The indexing figures include watcher/poll delays, recognition, rendering and sampling. The loop now yields for 16 ms between jobs and coalesces list refreshes within 400 ms.

## Large libraries

Each on-disk fixture mixes distinct text/Markdown with repeated PDF, scanned PDF, DOCX and PNG templates. The backend harness exercises real creation, hashing, duplicate detection, database commits, mid-queue restart, reconciliation, list, accent-insensitive search and SQLite integrity. For binary formats it supplies one synthetic extracted passage. The extraction and desktop suites measure real parsing/OCR separately. Times below are RC → alpha for one run per dataset. Search is p95 of 30 scoped queries.

| Documents | Discovery, ms | Index, ms | Unchanged rescan, ms | Reopen, ms | List, ms | Search p95, ms | Process high-water, MiB |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 100 | 21 → 17 | 539 → 392 | 20 → 17 | 3.09 → 1.97 | 1.64 → 1.78 | 1.15 → 0.63 | 11.5 → 10.2 |
| 1,000 | 159 → 146 | 3,496 → 3,247 | 128 → 122 | 1.85 → 2.23 | 13.83 → 12.79 | 2.20 → 1.81 | 14.8 → 13.6 |
| 5,000 | 921 → 787 | 17,349 → 16,696 | 641 → 627 | 2.45 → 2.60 | 74.17 → 69.82 | 10.27 → 8.16 | 24.4 → 23.2 |

An independent Edge run rendered the built UI with synthetic IPC results. Median of five interactions, measured from input/click to the second animation frame with reduced motion:

| Documents | Open Library, ms | Edit Context, ms |
|---:|---:|---:|
| 100 | 29.3 → 30.1 | 24.3 → 22.6 |
| 1,000 | 123.0 → 69.4 | 39.8 → 31.3 |
| 5,000 | 554.5 → 337.6 | 159.5 → 22.3 |

Rendering thousands of rows still costs hundreds of milliseconds. Windowing or pagination is a candidate for Library 2.0. Hashing and the final integrity check still read the file independently. These tests do not represent 5,000 distinct scanned textbooks, extended battery use or prolonged memory pressure on low-RAM machines.

## Package composition

The RC executable was 21,841,408 bytes and its portable ZIP was 14,333,030 bytes. The alpha executable is 21,832,192 bytes and its ZIP is 14,329,226 bytes, decreases of 9,216 and 3,804 bytes. The main uncompressed embedded OCR inputs are the LSTM core (3,896,484 bytes), English model (2,952,873 bytes) and Romanian model (1,692,160 bytes). PDF.js also embeds its worker (1,271,915 bytes) and document resources. The ZIP contains the executable, two notices, license, checksum and instructions.

## Reproduce

Run these from the Development/Releases/v0.2.0-alpha.1 directory with locked dependencies and the Windows prerequisites in instructions.txt. Use a separate checkout with the RC tag and the same benchmark harnesses for the earlier native/UI/backend runs. For the backend baseline, copy the ignored library_stress test into the RC test module. The extraction harness can load the exact baseline extractor from the local Git tag. Reports, images and generated datasets stay outside Git.

```powershell
node scripts/assets.mjs
node scripts/extraction-benchmark.mjs rc --baseline
node scripts/extraction-benchmark.mjs alpha
node scripts/backend-benchmark.mjs
npm.cmd run tauri -- build --debug --no-bundle
node scripts/native-benchmark.mjs
node scripts/library-ui-bench.mjs
node scripts/desktop-check.mjs --appearance --prepared
```
