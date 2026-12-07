// Offline comparison of the actual extraction module in a fresh Edge profile.
// Run from the repository root after 'node scripts/assets.mjs'.
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { build, preview } from "vite";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";

const label = process.argv[2] || "current";
assert.match(label, /^[a-z0-9.-]+$/i);
const outDir = path.resolve("artifacts/bench-extract");
const baseline = process.argv.includes("--baseline");
const previous = baseline
  ? execFileSync("git", ["show", "v0.1.7-rc.1:src/extract.ts"], {
      encoding: "utf8",
    })
  : undefined;
await mkdir(outDir, { recursive: true });
await build({
  configFile: false,
  logLevel: "error",
  plugins: previous
    ? [
        {
          name: "baseline-extractor",
          enforce: "pre",
          load(id) {
            if (path.resolve(id) === path.resolve("src/extract.ts"))
              return previous;
          },
        },
      ]
    : [],
  build: {
    outDir,
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve("src/extract.ts"),
      preserveEntrySignatures: "strict",
      output: { entryFileNames: "extract.mjs" },
    },
  },
});
const server = await preview({
  configFile: false,
  logLevel: "error",
  build: { outDir },
  preview: { host: "127.0.0.1", port: 0 },
});
const origin = "http://127.0.0.1:" + server.httpServer.address().port;
let browser, sampler;
try {
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage();
  await page.route(origin + "/fixture", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Extraction benchmark</title>",
    }),
  );
  await page.route("**/*", (route) =>
    route
      .request()
      .url()
      .startsWith(origin + "/")
      ? route.fallback()
      : route.abort(),
  );
  await page.addInitScript(() => {
    window.stats = { starts: 0, ends: 0, init: [], inits: new Map() };
    const Native = Worker;
    window.Worker = class extends Native {
      constructor(url, options) {
        super(url, options);
        this.ocr =
          String(url).endsWith("/worker.min.js") ||
          options?.name === "margin-document-ocr";
        if (this.ocr) {
          window.stats.starts++;
          const begin = performance.now();
          this.addEventListener(
            "message",
            (e) => {
              if (
                e.data.initialized ||
                (e.data.action === "initialize" && e.data.status === "resolve")
              )
                window.stats.init.push(performance.now() - begin);
            },
            false,
          );
        }
      }
      terminate() {
        if (this.ocr) window.stats.ends++;
        super.terminate();
      }
    };
  });
  await page.goto(origin + "/fixture");
  const lines = [
    "Photosynthesis stores light energy.",
    "România are munți și câmpii.",
  ];
  const images = await page.evaluate(
    (lines) =>
      lines.map((line) => {
        const canvas = document.createElement("canvas");
        canvas.width = 900;
        canvas.height = 120;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, 900, 120);
        ctx.fillStyle = "black";
        ctx.font = "38px Arial";
        ctx.fillText(line, 30, 74);
        return canvas.toDataURL("image/png").split(",")[1];
      }),
    lines,
  );
  const plain = await PDFDocument.create(),
    scans = await PDFDocument.create();
  const embedded = await Promise.all(
    images.map((s) => scans.embedPng(Buffer.from(s, "base64"))),
  );
  for (let i = 0; i < 6; i++) {
    plain
      .addPage([600, 200])
      .drawText(lines[0] + " Page " + (i + 1), { x: 10, y: 100, size: 16 });
    scans
      .addPage([450, 60])
      .drawImage(embedded[i % 2], { x: 0, y: 0, width: 450, height: 60 });
  }
  const fixtures = [
    ["text.pdf", Buffer.from(await plain.save()).toString("base64")],
    ["scan.pdf", Buffer.from(await scans.save()).toString("base64")],
    ["extra.png", images[1]],
  ];
  const run = ([name, b64]) =>
    page.evaluate(
      async ({ name, b64 }) => {
        const { extract } = await import("/extract.mjs");
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const t = performance.now();
        const pages = await extract({ id: name, path: name }, bytes);
        return {
          duration: performance.now() - t,
          pages: pages.map((p) => p.body.trim()),
        };
      },
      { name, b64 },
    );
  const client = await browser.newBrowserCDPSession();
  const { processInfo } = await client.send("SystemInfo.getProcessInfo");
  const ids = processInfo.map((p) => p.id);
  assert.ok(ids.every((id) => Number.isSafeInteger(id) && id > 0));
  // Sample existing isolated browser processes, including the fixture renderer.
  sampler = spawn(
    "powershell.exe",
    [
      "-NoProfile",
      "-Command",
      "$ids=@(" +
        ids.join(",") +
        "); while ($true) { $s=(Get-Process -Id $ids -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum; Write-Output $s; Start-Sleep -Milliseconds 100 }",
    ],
    { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] },
  );
  let samples = "";
  sampler.stdout.on("data", (chunk) => (samples += chunk));
  const rounds = [];
  for (let round = 0; round < 3; round++) {
    const results = [];
    for (const fixture of fixtures) {
      const { duration, pages } = await run(fixture);
      if (fixture[0] === "text.pdf") assert.equal(pages.length, 6);
      else if (fixture[0] === "scan.pdf")
        assert.deepEqual(
          pages,
          Array.from({ length: 6 }, (_, i) => lines[i % 2]),
        );
      else assert.deepEqual(pages, [lines[1]]);
      results.push(Math.round(duration));
    }
    rounds.push(results);
  }
  const lifecycle = await page.evaluate(() => ({
    workers: stats.starts,
    terminated: stats.ends,
    initMs: stats.init.map(Math.round),
  }));
  const values = samples
    .trim()
    .split(/\s+/)
    .map(Number)
    .filter((x) => x > 0);
  const report = {
    label,
    os: os.release(),
    cpu: os.cpus()[0].model,
    ramGiB: Math.round(os.totalmem() / 2 ** 30),
    edge: browser.version(),
    fixtureOrder: fixtures.map((f) => f[0]),
    roundsMs: rounds,
    lifecycle,
    peakSampledMiB: values.length
      ? Math.round(Math.max(...values) / 2 ** 20)
      : null,
    memorySamples: values.length,
  };
  await writeFile(
    "artifacts/extraction-" + label + ".json",
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report));
  assert.equal(lifecycle.workers, baseline ? 21 : 6);
  assert.equal(lifecycle.terminated, lifecycle.workers);
  if (!baseline) {
    await assert.rejects(
      run(["damaged.png", Buffer.from("invalid image").toString("base64")]),
    );
    const recovered = await run(fixtures[2]);
    assert.deepEqual(recovered.pages, [lines[1]]);
    console.log("PASS damaged image recovery on the next bilingual worker");
  }
} finally {
  sampler?.kill();
  await browser?.close();
  await server.close();
}
