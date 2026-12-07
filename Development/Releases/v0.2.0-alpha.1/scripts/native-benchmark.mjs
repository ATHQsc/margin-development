// Only the embedded debug build honors MARGIN_TEST_PROFILE.
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";

const exec = promisify(execFile);
const profile = await mkdtemp(
  path.join(os.tmpdir(), "margin-check-native-bench-"),
);
await exec(
  "cargo",
  [
    "test",
    "--locked",
    "--offline",
    "--manifest-path",
    "src-tauri/Cargo.toml",
    "checks::prepare_desktop_workspace",
    "--",
    "--exact",
    "--ignored",
  ],
  { env: { ...process.env, MARGIN_FIXTURE_DIR: profile } },
);
const results = [];
for (let run = 0; run < 2; run++) {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  const start = performance.now();
  const proc = spawn(path.resolve("src-tauri/target/debug/margin.exe"), [], {
    windowsHide: true,
    env: {
      ...process.env,
      MARGIN_TEST_PROFILE: profile,
      WEBVIEW2_USER_DATA_FOLDER: path.join(profile, "webview"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
        "--remote-debugging-address=127.0.0.1 --remote-debugging-port=" + port,
    },
  });
  const exited = once(proc, "exit");
  try {
    let browser;
    for (let i = 0; i < 200 && !browser; i++) {
      try {
        browser = await chromium.connectOverCDP("http://127.0.0.1:" + port, {
          timeout: 500,
        });
      } catch {
        await delay(50);
      }
    }
    assert.ok(browser, "Debug WebView2 did not start");
    const ctx = browser.contexts()[0];
    const page = ctx.pages()[0] ?? (await ctx.waitForEvent("page"));
    await page
      .getByRole("button", { name: "New project", exact: true })
      .first()
      .waitFor();
    const visibleMs = Math.round(performance.now() - start);
    await delay(1500);
    const session = await browser.newBrowserCDPSession();
    async function workingSet() {
      const { processInfo } = await session.send("SystemInfo.getProcessInfo");
      const ids = [
        ...new Set([proc.pid, ...processInfo.map((p) => p.id)]),
      ].filter((v) => Number.isSafeInteger(v) && v > 0);
      const result = await exec(
        "powershell.exe",
        [
          "-NoProfile",
          "-Command",
          "(Get-Process -Id " +
            ids.join(",") +
            " -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum",
        ],
        { windowsHide: true },
      );
      return Math.round(Number(result.stdout.trim()) / 1048576);
    }
    const idleMiB = await workingSet();
    assert.ok(idleMiB > 0);
    const result = { profile: run ? "reused" : "fresh", visibleMs, idleMiB };
    if (run === 1) {
      await page
        .getByRole("button", { name: "New project", exact: true })
        .first()
        .click();
      await page.getByLabel("Name", { exact: true }).fill("Lab");
      await page.getByRole("button", { name: "Confirm", exact: true }).click();
      await page.getByRole("heading", { name: "Lab", exact: true }).waitFor();
      const dir = path.join(profile, "Academic", "Lab", "Library");
      const png = await page.evaluate(() => {
        const c = document.createElement("canvas");
        c.width = 900;
        c.height = 240;
        const g = c.getContext("2d");
        g.fillStyle = "white";
        g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = "black";
        g.font = "34px Arial";
        g.fillText("Biology notes about cellular respiration.", 20, 90);
        return c.toDataURL("image/png").split(",")[1];
      });
      const started = performance.now();
      await writeFile(path.join(dir, "page.png"), Buffer.from(png, "base64"));
      for (let i = 0; i < 32; i++)
        await writeFile(
          path.join(dir, "notes-" + i + ".txt"),
          "Study exercise on cell respiration " + i,
        );
      let peak = 0,
        samples = 0;
      while (true) {
        peak = Math.max(peak, await workingSet());
        samples++;
        if ((await page.locator('[data-state="ready"]').count()) === 33) break;
        assert.ok(
          performance.now() - started < 120000,
          "Indexing did not complete",
        );
        await delay(300);
      }
      Object.assign(result, {
        indexed33Ms: Math.round(performance.now() - started),
        sampledPeakMiB: peak,
        samples,
      });
    }
    results.push(result);
  } finally {
    proc.kill();
    await exited;
    await delay(1200);
  }
}
console.log(JSON.stringify(results));
