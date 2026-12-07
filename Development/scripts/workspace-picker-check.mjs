// Tests the built UI's asynchronous picker lifecycle. The native picker itself
// is exercised separately by desktop-check.mjs with a synthetic Windows profile.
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
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.clock.install();
  await page.addInitScript(() => {
    let root = null;
    const picker = { calls: [], finish: null };
    window.testPicker = picker;
    window.__TAURI_INTERNALS__ = {
      async invoke(command, { op, args } = {}) {
        if (command === "appearance_surface" || op === "appearance") return null;
        if (command === "changed") return false;
        if (command !== "action") throw Error("Unexpected command: " + command);
        if (op === "state") return { root, spaces: [], language: "en-US" };
        if (op === "next" || op === "scan") return null;
        if (op !== "newWorkspace" && op !== "choose")
          throw Error("Unexpected action: " + op);
        picker.calls.push({ op, name: args.name });
        return new Promise((resolve, reject) => {
          picker.finish = (outcome) => {
            picker.finish = null;
            if (outcome === "error") return reject("error.accessDenied");
            if (outcome === "success") root = "C:\\Synthetic\\Study";
            resolve(outcome === "success");
          };
        });
      },
    };
  });

  await page.goto("http://127.0.0.1:" + server.httpServer.address().port);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const count = () => page.evaluate(() => window.testPicker.calls.length);
  const finish = (outcome) =>
    page.evaluate((result) => window.testPicker.finish(result), outcome);
  const setup = button("New workspace");
  const submit = button("Choose location…");
  const openForm = async () => {
    await setup.click();
    await page.getByLabel("Name", { exact: true }).fill("Study");
  };

  await setup.waitFor();
  await page.clock.fastForward(65000);
  assert.equal(
    await count(),
    0,
    "Startup opened a picker without a user action",
  );

  await openForm();
  await page.locator("dialog form").evaluate((form) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  assert.equal(
    await count(),
    1,
    "Duplicate form submissions opened two pickers",
  );
  assert.equal(await submit.isDisabled(), true);
  await finish("cancel");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await setup.waitFor();
  await page.clock.fastForward(65000);
  assert.equal(await count(), 1, "Cancellation reopened the picker");

  await openForm();
  await submit.click();
  await finish("error");
  await page
    .getByRole("dialog")
    .getByRole("alert")
    .filter({ hasText: "Margin cannot access that folder" })
    .waitFor();
  await page.clock.fastForward(65000);
  assert.equal(await count(), 2, "A failed selection retried automatically");
  await submit.click();
  await finish("success");
  await page.getByRole("heading", { name: "Study", exact: true }).waitFor();
  await button("New project").first().waitFor();
  assert.deepEqual(
    await page.evaluate(() => window.testPicker.calls),
    Array.from({ length: 3 }, () => ({ op: "newWorkspace", name: "Study" })),
  );
  assert.deepEqual(pageErrors, []);
  console.log(
    "PASS headless picker startup, duplicate submission, cancellation, explicit retry and project controls",
  );
} finally {
  await browser?.close();
  await server.close();
}
