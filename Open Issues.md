---
title: Open Issues
tags: [margin]
---

# Open Issues

[[Margin Home]] · [[Library 2.0 kickoff]]

GitHub had **zero open issues** when checked against the alpha.1 baseline on 2026-12-07. The items below come from repository benchmarks and release documentation. [Live GitHub issues](https://github.com/ATHQsc/margin-development/issues?q=is%3Aissue+is%3Aopen)

| Follow-up | Evidence | What would close it |
|---|---|---|
| Large libraries take time to open | At 5,000 documents, Library took 337.6 ms to mount in the alpha UI benchmark. | Compare candidate designs on the same fixtures, including keyboard navigation and selection. Record the chosen approach and result. |
| Startup and peak memory vary | Two alpha fresh-profile launches measured 1,442 and 542 ms. Sampled processing peaks were 459 and 502 MiB. | Repeat under controlled conditions before making a startup or memory claim. |
| Clean Windows validation is pending | The builder and portable package passed development-PC checks. | Run the portable ZIP and source builder on clean Windows x64, then record the Windows build, WebView2 state and result before stable promotion. |

[Benchmark evidence](https://github.com/ATHQsc/margin-development/blob/v0.2.0-alpha.1/BENCHMARKS.md) · [Verification record](https://github.com/ATHQsc/margin-development/blob/development/0.2.0/PROGRESS.md) · [Fresh Windows checklist](https://github.com/ATHQsc/margin-development/blob/development/0.2.0/instructions.txt)
