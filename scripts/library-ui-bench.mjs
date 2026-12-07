// Render the actual production UI with synthetic IPC replies. No database or library access.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";

const server = await preview({
  configFile: false,
  logLevel: "silent",
  build: { outDir: process.argv[2] || "dist" },
  preview: { host: "127.0.0.1", port: 0 },
});
let browser;
try {
  browser = await chromium.launch({ channel: "msedge", headless: true });
  console.log(
    "Edge",
    browser.version(),
    "input/click to second animation frame in ms",
  );
  for (const count of [100, 1000, 5000]) {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    page.setDefaultTimeout(60000);
    await page.addInitScript((count) => {
      const root = "C:\\Synthetic";
      const space = {
        id: "s",
        name: "Biology",
        kind: "proiect",
        archived: 0,
        memory: "",
        instructions: "",
      };
      const docs = Array.from({ length: count }, (_, i) => {
        const n = (i * 4919) % count;
        const relativePath =
          "Library\\Notes " + n + [".txt", ".pdf", ".docx", ".png"][n % 4];
        return {
          id: String(n),
          relativePath,
          path: root + "\\Biology\\" + relativePath,
          state: "ready",
          hash: String(n),
          error: "",
        };
      });
      window.__TAURI_INTERNALS__ = {
        async invoke(command, { op } = {}) {
          if (command === "changed") return false;
          if (
            command === "appearance_surface" ||
            ["appearance", "scan", "next"].includes(op)
          )
            return null;
          if (op === "state")
            return { root, spaces: [space], language: "en-US" };
          if (op === "list") return { docs, entries: [] };
          throw Error("Unexpected command " + command + " " + op);
        },
      };
    }, count);
    await page.goto("http://127.0.0.1:" + server.httpServer.address().port);
    await page.waitForFunction(
      (count) => document.querySelectorAll(".row").length === count,
      count,
    );
    const tab = (name) =>
      page.locator(".tabs").getByRole("button", { name, exact: true });
    async function measure(event, action) {
      await page.evaluate((event) => {
        window.sample = new Promise((resolve) =>
          document.addEventListener(
            event,
            () => {
              const start = performance.now();
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve(performance.now() - start)),
              );
            },
            { capture: true, once: true },
          ),
        );
      }, event);
      await action();
      return page.evaluate(() => window.sample);
    }
    const navigation = [],
      typing = [];
    for (let i = 0; i < 5; i++) {
      await tab("Context").click();
      const memory = page.getByRole("textbox", {
        name: "Persistent memory",
        exact: true,
      });
      await memory.focus();
      typing.push(await measure("input", () => page.keyboard.type("x")));
      await page.keyboard.press("Backspace");
      navigation.push(await measure("click", () => tab("Library").click()));
      assert.equal(await page.locator(".row").count(), count);
    }
    const median = (samples) => samples.sort((a, b) => a - b)[2].toFixed(1);
    console.log(
      count + " documents, median of five:",
      "open library",
      median(navigation),
      "edit Context",
      median(typing),
    );
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
