import assert from "node:assert/strict";
import { preview } from "vite";
import { chromium } from "playwright-core";

const server = await preview({
  configFile: false,
  logLevel: "silent",
  preview: { host: "127.0.0.1", port: 0 },
});
let browser;
try {
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const root = "C:\\Synthetic";
    const project = {
      id: "biology",
      name: "Biology",
      kind: "proiect",
      archived: 0,
      instructions: "",
      memory: "",
    };
    const folder = "Library\\Field";
    const fixture = (window.fixture = {
      armed: false,
      pending: [],
      saves: [],
      folder,
    });
    const rows = (name) => ({
      docs: [
        {
          id: "sample",
          path: root + "\\Biology\\" + folder + "\\" + name,
          relativePath: folder + "\\" + name,
          state: "ready",
          hash: "1",
          error: "",
        },
      ],
      entries: [],
    });
    window.__TAURI_INTERNALS__ = {
      async invoke(command, { op, args } = {}) {
        if (command === "changed") return false;
        if (
          command === "appearance_surface" ||
          ["appearance", "explore", "scan", "next"].includes(op)
        )
          return null;
        if (op === "state")
          return { root, spaces: [project], language: "en-US" };
        if (op === "list")
          return fixture.armed
            ? new Promise((resolve) =>
                fixture.pending.push((name) => resolve(rows(name))),
              )
            : rows("original.txt");
        if (op === "context") throw "error.accessDenied";
        if (op === "save")
          return new Promise((resolve) =>
            fixture.saves.push({ args, resolve }),
          );
        if (op === "folders") return [{ id: "field", path: folder }];
        if (op === "search")
          return [
            {
              doc: "sample",
              anchor: "1",
              text: args.folder === folder ? "Field result" : "Project result",
            },
          ];
        throw Error("Unexpected operation " + command + " " + op);
      },
    };
  });
  await page.goto("http://127.0.0.1:" + server.httpServer.address().port);
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.getByText("original.txt", { exact: true }).waitFor();
  await page.evaluate(() => (window.fixture.armed = true));
  for (const count of [1, 2]) {
    await button("Open folder").click();
    await page.waitForFunction(
      (n) => window.fixture.pending.length === n,
      count,
    );
  }
  await page.evaluate(() => window.fixture.pending[1]("newest.txt"));
  await page.getByText("newest.txt", { exact: true }).waitFor();
  await page.evaluate(async () => {
    window.fixture.pending[0]("stale.txt");
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
  assert.equal(await page.getByText("newest.txt", { exact: true }).count(), 1);
  assert.equal(await page.getByText("stale.txt", { exact: true }).count(), 0);
  await page.getByRole("button", { name: /All folders/ }).click();
  await page.getByRole("combobox").first().selectOption("Library\\Field");
  await button("Show documents").click();
  await page.getByPlaceholder("Search documents…").fill("needle");
  await page.getByText("Field result").waitFor();
  await button("Search entire project").click();
  await page.getByText("Project result").waitFor();
  await button("Search in Library\\Field").click();
  await page.getByText("Field result").waitFor();
  await button("Context").click();
  const memory = page.getByRole("textbox", {
    name: "Persistent memory",
    exact: true,
  });
  await memory.fill("Unsaved memory");
  await button("Save context").click();
  await page.getByRole("alert").filter({ hasText: "cannot access" }).waitFor();
  await button("Library").click();
  await button("Keep editing").click();
  assert.equal(await memory.inputValue(), "Unsaved memory");
  await button("Materials").click();
  await button("Discard changes").click();
  await button("Add").click();
  const title = page.getByRole("textbox", { name: "Title", exact: true });
  await title.fill("Earlier draft");
  await button("Save").click();
  await page.waitForFunction(() => window.fixture.saves.length === 1);
  await button("Back").click();
  await button("Discard changes").click();
  await button("Add").click();
  await title.fill("Later draft");
  await page.evaluate(() => window.fixture.saves[0].resolve("earlier-id"));
  await button("Save").click();
  await page.waitForFunction(() => window.fixture.saves.length === 2);
  const saved = await page.evaluate(() => window.fixture.saves[1].args);
  assert.equal(saved.id, undefined);
  assert.equal(saved.title, "Later draft");
  assert.deepEqual(errors, []);
  console.log(
    "PASS reversed document refreshes, folder/project search scope and draft retention after a failed save",
  );
} finally {
  await browser?.close();
  await server.close();
}
