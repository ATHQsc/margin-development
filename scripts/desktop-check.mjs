import { promisify } from "node:util";
import assert from "node:assert/strict";
import { checkInteractions } from "./interaction-check.mjs";
import { chromium } from "playwright-core";
import { spawn, execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { createServer } from "node:net";
const profile = await fs.mkdtemp(path.join(os.tmpdir(), "margin-check-"));
const server = createServer();
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
await new Promise((r) => server.close(r));
const prepared = process.argv.includes("--prepared");
const appearance = process.argv.includes("--appearance");
const audit = process.argv.includes("--audit");
const installedExecutable = process.argv[2]?.startsWith("--")
  ? undefined
  : process.argv[2];
if (prepared) {
  await promisify(execFile)(
    "cargo",
    [
      "test",
      "--locked",
      "--offline",
      "--manifest-path",
      "src-tauri/Cargo.toml",
      "checks::prepare_desktop_workspace",
      "--",
      "--ignored",
      "--exact",
    ],
    { env: { ...process.env, MARGIN_FIXTURE_DIR: profile }, windowsHide: true },
  );
}
const launch = () =>
  spawn(
    installedExecutable ||
      (audit &&
        process.argv[3] &&
        !process.argv[3].startsWith("--") &&
        process.argv[3]) ||
      path.resolve("src-tauri/target/debug/margin.exe"),
    [],
    {
      windowsHide: true,
      env: {
        ...process.env,
        MARGIN_TEST_PROFILE: profile,
        WEBVIEW2_USER_DATA_FOLDER: path.join(profile, "webview"),
        WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
          "--remote-debugging-address=127.0.0.1 --remote-debugging-port=" +
          port,
      },
    },
  );
let proc = launch();
const artifacts = path.resolve("artifacts");
await fs.mkdir(artifacts, { recursive: true });
const runFile = promisify(execFile);
const pickerTest = path.join(profile, "SelectTestFolder.exe");
async function selectFolder(folder) {
  if (!(await fs.stat(pickerTest).catch(() => null))) {
    const framework = path.join(
      process.env.SystemRoot,
      "Microsoft.NET/Framework64/v4.0.30319",
    );
    const refs = ["WindowsBase", "UIAutomationTypes", "UIAutomationClient"].map(
      (a) => "/reference:" + path.join(framework, "WPF", a + ".dll"),
    );
    await runFile(
      path.join(framework, "csc.exe"),
      [
        "/nologo",
        "/out:" + pickerTest,
        ...refs,
        path.resolve("scripts/SelectTestFolder.cs"),
      ],
      { windowsHide: true },
    );
  }
  await runFile(pickerTest, [String(proc.pid), folder], {
    windowsHide: true,
    timeout: 25000,
  });
}
async function attach() {
  let browser;
  for (let i = 0; i < 60 && !browser; i++) {
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:" + port, {
        timeout: 1000,
      });
    } catch {
      await delay(400);
    }
  }
  if (!browser) throw Error("WebView2 indisponibil");
  let p;
  for (let i = 0; i < 40 && !p; i++) {
    p = browser.contexts().flatMap((c) => c.pages())[0];
    if (!p) await delay(250);
  }
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => console.error("Renderer:", e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  return p;
}
async function check(p) {
  if (process.argv.includes("--appearance-setup")) {
    const { checkSetupThemes } = await import("./appearance-check.mjs");
    return checkSetupThemes(p, artifacts);
  }
  if (!installedExecutable) {
    const button = (name) => p.getByRole("button", { name, exact: true });
    if (!prepared) {
      await button("New workspace").waitFor();
      await p.screenshot({
        path: path.join(artifacts, "workspace-setup.png"),
      });
      await button("New workspace").click();
      await p.getByLabel("Name", { exact: true }).fill("Academic");
      await button("Choose location…").click();
      await selectFolder("--cancel");
      await p.getByRole("dialog").waitFor({ state: "hidden" });
      await button("New workspace").click();
      await p.getByLabel("Name", { exact: true }).fill("Academic");
      await button("Choose location…").click();
      await selectFolder(profile);
    }
    await button("New project").first().waitFor();
    assert.equal(
      await fs
        .stat(path.join(profile, "Academic"))
        .then((x) => x.isDirectory()),
      true,
    );
    assert.equal(await p.locator("nav button").count(), 0);
    await button("New project").first().click();
    await p.getByLabel("Name", { exact: true }).fill("Biology");
    await button("Confirm").click();
    await p.getByRole("heading", { name: "Biology", exact: true }).waitFor();
    assert.equal(await button("Biology").getAttribute("aria-current"), "page");
    const academic = path.join(profile, "Academic");
    assert.deepEqual(
      (await fs.readdir(path.join(academic, "Biology"))).sort(),
      [
        "Library",
        "Materials",
        "Context",
        "Curriculum",
        "Planner",
        "Conversations",
      ].sort(),
    );
    await p.screenshot({ path: path.join(artifacts, "library-en.png") });
    await button("Settings").click();
    await p.getByLabel("AI response language").selectOption("en-US");
    await p.getByLabel("Language", { exact: true }).selectOption("ro-RO");
    await p.getByLabel("Limba răspunsurilor AI").waitFor();
    assert.equal(
      await p.getByLabel("Limba răspunsurilor AI").inputValue(),
      "en-US",
    );
    await p.keyboard.press("Escape");
    await button("Proiect nou").click();
    await p.getByLabel("Nume", { exact: true }).fill("Română");
    await button("Confirmă").click();
    await p.getByRole("heading", { name: "Română", exact: true }).waitFor();
    assert.deepEqual(
      (await fs.readdir(path.join(academic, "Română"))).sort(),
      [
        "Bibliotecă",
        "Materiale",
        "Context",
        "Programă",
        "Planificare",
        "Conversații",
      ].sort(),
    );
    await p.screenshot({ path: path.join(artifacts, "library-ro.png") });
    console.log(
      "PASS fresh defaults, bilingual workspaces, preference independence",
    );
  }
  if (process.argv.includes("--reliability")) {
    const button = (name) => p.getByRole("button", { name, exact: true });
    await button("Context").click();
    const memory = () =>
      p.getByRole("textbox", { name: "Memorie persistentă", exact: true });
    const instructions = () =>
      p.getByRole("textbox", {
        name: "Instrucțiuni pentru proiect",
        exact: true,
      });
    await instructions().fill("Instrucțiuni de verificare");
    await memory().fill("Ciornă locală");
    await button("Biology").click();
    await button("Continuă editarea").click();
    assert.equal(await memory().inputValue(), "Ciornă locală");
    await button("Salvează contextul").click();
    await p
      .getByRole("status")
      .filter({ hasText: "Context salvat." })
      .waitFor();
    await memory().fill("Nu salva această modificare");
    await button("Biology").click();
    await button("Renunță la modificări").click();
    await p.getByRole("heading", { name: "Biology", exact: true }).waitFor();
    await button("Context").click();
    assert.equal(await memory().inputValue(), "");
    await button("Română").click();
    await button("Context").click();
    assert.equal(await memory().inputValue(), "Ciornă locală");
    proc.kill();
    await new Promise((resolve) => proc.once("exit", resolve));
    proc = launch();
    p = await attach();
    await button("Română").click();
    await button("Context").click();
    assert.equal(await memory().inputValue(), "Ciornă locală");
    assert.equal(
      await instructions().inputValue(),
      "Instrucțiuni de verificare",
    );
    console.log(
      "PASS keep, save and discard Context drafts across projects and native process restart",
    );
  } else if (appearance) {
    const { checkAppearance } = await import("./appearance-check.mjs");
    await checkAppearance(p, artifacts, profile);
    proc.kill();
    await new Promise((resolve) => proc.once("exit", resolve));
    proc = launch();
    p = await attach();
    await p.locator("html[data-theme=vice][data-motion=subtle]").waitFor();
    assert.equal(
      await p.evaluate(() =>
        document.documentElement.style.getPropertyValue("--accent"),
      ),
      "#d0bfea",
    );
    console.log("PASS appearance persisted after native process restart");
  } else if (audit) {
    await checkInteractions(p, artifacts, profile);
  } else if (installedExecutable) {
    await p
      .getByRole("button", { name: "New workspace", exact: true })
      .waitFor();
    await p.screenshot({ path: path.join(artifacts, "prima-lansare.png") });
    console.log(
      "PASS installed release first launch and academic root selection screen",
    );
  } else {
    const external = [];
    p.on("request", (r) => {
      if (
        /^https?:/.test(r.url()) &&
        !["tauri.localhost", "ipc.localhost"].includes(
          new URL(r.url()).hostname,
        )
      )
        external.push(new URL(r.url()).hostname);
    });
    await p.getByRole("heading", { name: "Română", exact: true }).waitFor();
    await fs.writeFile(
      path.join(profile, "Academic/Română/Bibliotecă/Lecție.md"),
      "Țările române și cetățile medievale.",
    );
    await p.getByText("Indexat", { exact: true }).first().waitFor();
    await p.getByPlaceholder("Caută în documente…").fill("cetatile");
    await p.getByText(/Lecție.md · § 1/).click();
    await p.locator("pre").filter({ hasText: "Țările române" }).waitFor();
    await p
      .getByRole("button", { name: "Bibliotecă", exact: true })
      .last()
      .click();
    await p.getByPlaceholder("Caută în documente…").fill("");
    await p.screenshot({ path: path.join(artifacts, "biblioteca.png") });
    await p.getByRole("button", { name: "Proiect nou", exact: true }).click();
    await p.getByLabel("Nume", { exact: true }).fill("Pregătire admitere");
    await p.getByRole("button", { name: "Confirmă" }).click();
    await p
      .getByRole("button", { name: "Pregătire admitere", exact: true })
      .click();
    await p.getByRole("button", { name: "Context", exact: true }).click();
    await p
      .getByLabel("Memorie persistentă")
      .fill("Prefer explicații în pași.");
    await p.getByRole("button", { name: "Salvează contextul" }).click();
    await p.getByText("Context salvat.").waitFor();
    await p.getByRole("button", { name: "Materiale", exact: true }).click();
    await p.getByRole("button", { name: "Adaugă", exact: true }).click();
    await p.getByLabel("Titlu", { exact: true }).fill("Formule");
    await p
      .getByLabel("Conținut")
      .fill("Viteza medie este raportul dintre distanță și timp.");
    await p.getByRole("button", { name: "Salvează", exact: true }).click();
    for (const fmt of ["DOCX", "PDF"]) {
      await p.getByRole("button", { name: "Exportă " + fmt }).click();
      await p
        .getByRole("status")
        .filter({ hasText: "Formule." + fmt.toLowerCase() })
        .waitFor();
    }
    await p
      .getByRole("button", { name: "Bibliotecă", exact: true })
      .first()
      .click();
    const png = await p.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 1100;
      canvas.height = 170;
      const c = canvas.getContext("2d");
      c.fillStyle = "white";
      c.fillRect(0, 0, 1100, 170);
      c.font = "42px Arial";
      c.fillStyle = "black";
      c.fillText("Geografia României. Munții Carpați.", 35, 90);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    await fs.writeFile(
      path.join(profile, "Academic/Pregătire admitere/Hartă.png"),
      Buffer.from(png, "base64"),
    );
    await p
      .getByText("Indexat", { exact: true })
      .nth(2)
      .waitFor({ timeout: 90000 });
    await p.getByPlaceholder("Caută în documente…").fill("distanta");
    for (const ext of ["pdf", "docx"]) {
      await p
        .locator("button.row")
        .filter({ hasText: "Formule." + ext })
        .filter({ hasText: "distanță" })
        .first()
        .waitFor();
    }
    await p.getByPlaceholder("Caută în documente…").fill("Carpati");
    await p.getByText("Hartă.png · Imagine").waitFor();
    console.log("PASS offline OCR, exported PDF/DOCX ingestion");
    console.log(
      "PASS desktop navigation, indexed search, context, workspace creation, material editing and both exports. Profile:",
      profile,
    );
    if (external.length)
      throw Error("Cereri externe neașteptate: " + external.join(","));
    await p
      .getByRole("button", { name: "Copii de siguranță", exact: true })
      .click();
    await p.getByRole("button", { name: "Creează o copie" }).click();
    await p.getByText("Copie salvată.").waitFor();
    await p.keyboard.press("Escape");
    await p
      .getByRole("button", { name: "Privire de ansamblu", exact: true })
      .click();
    await p.getByRole("heading", { name: "Privire de ansamblu" }).waitFor();
    await p.screenshot({ path: path.join(artifacts, "ansamblu.png") });
    console.log("PASS local request audit, backup and dashboard");
    proc.kill();
    await new Promise((r) => proc.once("exit", r));
    await delay(1000);
    proc = launch();
    p = await attach();
    await p
      .getByRole("button", { name: "Pregătire admitere", exact: true })
      .click();
    await p.getByRole("button", { name: "Context", exact: true }).click();
    const memory = await p.getByLabel("Memorie persistentă").inputValue();
    if (memory !== "Prefer explicații în pași.")
      throw Error("Memorie pierdută după repornire");
    await p.getByRole("button", { name: "Materiale", exact: true }).click();
    await p.getByText("Formule", { exact: true }).waitFor();
    await p.getByRole("button", { name: "Română", exact: true }).click();
    await p.getByRole("button", { name: "Bibliotecă", exact: true }).click();
    const original = path.join(profile, "Academic/Română/Bibliotecă/Lecție.md");
    await fs.writeFile(original, "Domnitorul Mircea și documentul revizuit.");
    await fs.copyFile(original, path.join(profile, "Academic/Română/Copie.md"));
    await p.getByText("Indexat", { exact: true }).nth(1).waitFor();
    await p.getByPlaceholder("Caută în documente…").fill("revizuit");
    await p
      .locator("button.row")
      .filter({ hasText: "revizuit" })
      .first()
      .waitFor();
    if ((await p.locator("button.row").count()) !== 1)
      throw Error("Pasaj duplicat");
    await p.getByRole("button", { name: "Setări", exact: true }).click();
    await p.getByLabel("Limbă", { exact: true }).selectOption("en-US");
    await p.getByRole("heading", { name: "Settings" }).waitFor();
    await p.keyboard.press("Escape");
    await p.getByPlaceholder("Search documents…").fill("revizuit");
    await p.locator("button.row").filter({ hasText: "revizuit" }).waitFor();
    assert.ok(
      (
        await fs.stat(path.join(profile, "Academic/Română/Bibliotecă"))
      ).isDirectory(),
    );
    await p.getByRole("button", { name: "New project", exact: true }).click();
    await p.getByLabel("Name", { exact: true }).fill("Design");
    await p.getByRole("button", { name: "Confirm", exact: true }).click();
    await p.getByRole("button", { name: "Design", exact: true }).waitFor();
    assert.ok(
      (
        await fs.stat(path.join(profile, "Academic/Design/Library"))
      ).isDirectory(),
    );
    console.log(
      "PASS indexed Romanian sources survive language changes; new folders follow English",
    );
    console.log(
      "PASS process restart, modified-source indexing and duplicate suppression",
    );
    proc.kill();
    await new Promise((resolve) => proc.once("exit", resolve));
    const originalWorkspace = path.join(profile, "Academic");
    const disconnected = path.join(profile, "disconnected");
    await fs.rename(originalWorkspace, disconnected);
    proc = launch();
    p = await attach();
    await p.getByText(/^Your workspace folder is unavailable/).waitFor();
    assert.equal(await p.getByText(/os error 3/i).count(), 0);
    await fs.rename(disconnected, originalWorkspace);
    const reopen = p.getByRole("button", {
      name: "Open existing workspace",
      exact: true,
    });
    if (prepared) {
      assert.ok(await reopen.isEnabled());
      proc.kill();
      await new Promise((resolve) => proc.once("exit", resolve));
      proc = launch();
      p = await attach();
    } else {
      await reopen.click();
      await selectFolder(originalWorkspace);
    }
    await p
      .getByRole("button", { name: "Pregătire admitere", exact: true })
      .click();
    await p.getByRole("button", { name: "Context", exact: true }).click();
    assert.equal(
      await p.getByLabel("Persistent memory").inputValue(),
      "Prefer explicații în pași.",
    );
    console.log(
      "PASS missing workspace recovery in the native interface, including existing project memory",
    );
  }
}
try {
  await check(await attach());
} finally {
  proc.kill();
}
