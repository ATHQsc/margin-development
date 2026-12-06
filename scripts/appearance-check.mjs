import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { readFileSync } from "node:fs";

const registry = JSON.parse(
  readFileSync(new URL("../src/appearance-registry.json", import.meta.url)),
);
const labels = JSON.parse(
  readFileSync(new URL("../src/locales/en.json", import.meta.url)),
).appearance;
export async function checkAppearance(page, artifacts, profile) {
  const button = (name) => page.getByRole("button", { name, exact: true });
  const settings = async () => {
    await button("Settings").click();
    await button("Appearance").click();
  };
  const dismiss = async () => {
    await page.keyboard.press("Escape");
    await page.locator("dialog").waitFor({ state: "detached" });
  };
  const radio = (id) =>
    page.getByRole("radio", { name: labels.themes[id], exact: true });
  const choose = (id) =>
    page
      .locator("label.theme-option")
      .filter({ has: radio(id) })
      .click();
  const theme = (id) => page.locator("html[data-theme=" + id + "]").waitFor();
  const api = (op, args = {}) =>
    page.evaluate(
      ([op, args]) => window.__TAURI_INTERNALS__.invoke("action", { op, args }),
      [op, args],
    );
  const out = path.join(artifacts, "appearance");
  await fs.mkdir(out, { recursive: true });
  const shot = async (id, view) => {
    await page.screenshot({
      path: path.join(out, id + "-" + view + ".png"),
      animations: "disabled",
    });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "horizontal overflow in " + view,
    );
  };
  await theme("matte");
  await button("Setări").click();
  await button("Aspect").click();
  await page.getByLabel("Redu mișcarea", { exact: true }).waitFor();
  assert.equal(await page.getByRole("radio").count(), 9);
  await page.getByRole("radio", { name: "Hârtie", exact: true }).waitFor();
  await shot("ro", "aspect");
  await button("General").click();
  await page.getByLabel("Limbă", { exact: true }).selectOption("en-US");
  await button("Appearance").waitFor();
  await dismiss();
  const snap = await api("state");
  assert.equal(
    (await fs.realpath(snap.root)).replace(/^\\\\\?\\/, "").toLowerCase(),
    (await fs.realpath(path.join(profile, "Academic")))
      .replace(/^\\\\\?\\/, "")
      .toLowerCase(),
  );
  const project = snap.spaces.find((s) => s.name === "Biology");
  assert.ok(project);
  const files = path.join(profile, "Academic", "Biology", "Library");
  await fs.writeFile(
    path.join(files, "Ecology.txt"),
    "A population is a group of organisms of one species living in the same area.",
  );
  const fixtureImage = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 120;
    const c = canvas.getContext("2d");
    c.fillStyle = "#f1c15f";
    c.fillRect(0, 0, 400, 120);
    c.fillStyle = "#122842";
    c.font = "28px Segoe UI";
    c.fillText("Field observations", 24, 65);
    return canvas.toDataURL().split(",")[1];
  });
  await fs.writeFile(
    path.join(files, "Field.png"),
    Buffer.from(fixtureImage, "base64"),
  );
  for (const [kind, title, body] of [
    ["Materiale", "Revision notes", "Review population dynamics."],
    ["Programă", "Ecology", "În studiu"],
    ["Planificare", "Study session", "2030-03-05T13:00"],
    ["Conversații", "Field notes", "Compare the two populations."],
  ]) {
    await api("save", { space: project.id, kind, title, body });
  }
  await button("Biology").click();
  // Dispatch one switch per frame so React paints each intermediate selection.
  await page.locator(".tabs").evaluate(async (bar) => {
    const buttons = [...bar.querySelectorAll("button")];
    for (let i = 0; i < 10; i++) {
      buttons[i % buttons.length].click();
      await new Promise(requestAnimationFrame);
    }
  });
  assert.equal(
    await page.locator(".tabs [aria-current]").textContent(),
    "Curriculum",
  );
  await page
    .locator(".tabs")
    .getByRole("button", { name: "Library", exact: true })
    .click();
  await page.waitForFunction(() => {
    const selected = document
      .querySelector(".tabs [aria-current]")
      ?.getBoundingClientRect();
    const line = document
      .querySelector(".tab-indicator")
      ?.getBoundingClientRect();
    return (
      selected &&
      line &&
      Math.abs(line.x - selected.x) < 1 &&
      Math.abs(line.width - selected.width) < 1
    );
  });
  const rail = page.locator("button[aria-controls=workspace-sidebar]");
  await rail.evaluate(async (button) => {
    button.click();
    await new Promise(requestAnimationFrame);
    button.click();
  });
  assert.equal(await rail.getAttribute("aria-expanded"), "true");
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press("Control+k");
    await page.keyboard.type("Ecology");
    assert.equal(await page.locator("dialog input").inputValue(), "Ecology");
    await dismiss();
  }
  await page
    .locator("button.row")
    .filter({ hasText: "Ecology.txt" })
    .getByText("Indexed", { exact: true })
    .waitFor({ timeout: 60000 });
  const original = await api("list", { space: project.id });
  for (const id of Object.keys(registry.themes)) {
    await settings();
    await choose(id);
    await theme(id);
    assert.ok(await radio(id).isChecked());
    await shot(id, "settings");
    await dismiss();
    for (const tab of [
      "Library",
      "Materials",
      "Context",
      "Curriculum",
      "Planner",
      "Conversations",
    ]) {
      await page
        .locator(".tabs")
        .getByRole("button", { name: tab, exact: true })
        .click();
      await shot(id, tab.toLowerCase());
      if (tab === "Materials") {
        await page
          .locator(".row")
          .filter({ hasText: "Revision notes" })
          .click();
        await page.locator("textarea.editor").waitFor();
        await shot(id, "editor");
        await button("Back").click();
      }
      if (tab === "Library") {
        await page.locator(".row").filter({ hasText: "Field.png" }).click();
        await page.locator("img.preview").waitFor({ timeout: 30000 });
        const pixel = await page
          .locator("img.preview")
          .evaluate(async (img) => {
            await img.decode();
            const c = document.createElement("canvas").getContext("2d");
            c.drawImage(img, 0, 0);
            return {
              rgba: [...c.getImageData(0, 0, 1, 1).data],
              filter: getComputedStyle(img).filter,
            };
          });
        assert.deepEqual(pixel, { rgba: [241, 193, 95, 255], filter: "none" });
        await shot(id, "reader");
        await page
          .locator(".view-content")
          .getByRole("button", { name: "Library", exact: true })
          .click();
      }
    }
    await button("Overview").click();
    await page
      .getByRole("heading", { name: "Overview", exact: true })
      .waitFor();
    await shot(id, "overview");
    await button("Biology").click();
    for (const [name, v] of [
      ["Academic profile", "profile"],
      ["Backups", "backups"],
    ]) {
      await button(name).click();
      await shot(id, v);
      await dismiss();
    }
    await page.keyboard.press("Control+k");
    await page.locator("dialog").waitFor();
    await shot(id, "commands");
    await dismiss();
  }
  const after = await api("list", { space: project.id });
  assert.deepEqual(after.entries, original.entries);
  assert.deepEqual(
    after.docs.map((d) => d.id).sort(),
    original.docs.map((d) => d.id).sort(),
  );
  await settings();
  await page.getByLabel("Follow system appearance").check();
  await page.getByLabel("Light theme", { exact: true }).selectOption("paper");
  await page.getByLabel("Dark theme", { exact: true }).selectOption("vice");
  for (const [scheme, id] of [
    ["light", "paper"],
    ["dark", "vice"],
  ]) {
    await page.emulateMedia({ colorScheme: scheme });
    await theme(id);
    assert.ok(await radio(id).isChecked());
  }
  await choose("midnight");
  await page.emulateMedia({ colorScheme: "light" });
  await theme("midnight");
  await page.getByLabel("Animations", { exact: true }).selectOption("off");
  assert.equal(
    await page
      .locator(".app")
      .evaluate((el) => getComputedStyle(el).transitionDuration),
    "0s",
  );
  await page.getByLabel("Animations", { exact: true }).selectOption("refined");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator("html[data-motion=off]").waitFor();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator("html[data-motion=refined]").waitFor();
  await page.getByLabel("Reduce motion", { exact: true }).check();
  await page.locator("html[data-motion=off]").waitFor();
  await button("Reset appearance").click();
  await theme("matte");
  await page.locator("html[data-motion=refined]").waitFor();
  await page.getByLabel("Reduce motion", { exact: true }).focus();
  await shot("matte", "keyboard");
  await dismiss();
  for (const mode of ["normal", "reduced"]) {
    await page.emulateMedia({
      reducedMotion: mode === "normal" ? "no-preference" : "reduce",
    });
    const bar = page.locator(".tabs");
    await bar.getByRole("button", { name: "Library", exact: true }).click();
    await bar.evaluate((el) =>
      el.getAnimations({ subtree: true }).forEach((a) => a.finish()),
    );
    await page.screenshot({
      path: path.join(out, "tabs-" + mode + "-before.png"),
    });
    const tabFrames = [];
    for (const time of [0, 60, 160]) {
      const state = await bar.evaluate(async (el, t) => {
        if (t === 0) {
          [...el.querySelectorAll("button")]
            .find((b) => b.textContent === "Planner")
            .click();
          await new Promise(requestAnimationFrame);
        }
        const line = el.querySelector(".tab-indicator");
        const moves = line.getAnimations();
        for (const anim of moves) {
          anim.pause();
          anim.currentTime = t;
        }
        return {
          t,
          x: line.getBoundingClientRect().x,
          active: el.querySelector("[aria-current]").textContent,
          moves: moves.length,
        };
      }, time);
      assert.equal(state.active, "Planner");
      if (time === 0) assert.equal(state.moves > 0, mode === "normal");
      tabFrames.push(state);
      await page.screenshot({
        path: path.join(out, "tabs-" + mode + "-" + time + ".png"),
      });
    }
    if (mode === "normal")
      assert.ok(
        tabFrames[0].x < tabFrames[1].x && tabFrames[1].x < tabFrames[2].x,
      );
    await fs.writeFile(
      path.join(out, "tabs-" + mode + ".json"),
      JSON.stringify(tabFrames),
    );
    await bar.evaluate((el) =>
      el.getAnimations({ subtree: true }).forEach((a) => a.finish()),
    );
    const planner = bar.getByRole("button", { name: "Planner", exact: true });
    await planner.focus();
    await page.screenshot({
      path: path.join(out, "command-" + mode + "-before.png"),
    });
    await page.keyboard.press("Control+k");
    await page.keyboard.press("e");
    const commandEvidence = async () =>
      page.locator("dialog").evaluate((el) => ({
        focused: document.activeElement === el.querySelector("input"),
        query: el.querySelector("input").value,
        fieldY: el.querySelector("input").getBoundingClientRect().y,
        results: [...el.querySelectorAll(".menu button")].map((b) =>
          b.textContent.trim(),
        ),
      }));
    const first = await commandEvidence();
    assert.ok(first.focused);
    assert.equal(first.query, "e");
    await page.screenshot({
      path: path.join(out, "command-" + mode + "-first.png"),
    });
    await page.keyboard.type("cology");
    const filtered = await commandEvidence();
    assert.equal(filtered.query, "ecology");
    assert.equal(filtered.fieldY, first.fieldY);
    assert.ok(filtered.results.some((text) => text.includes("ecology")));
    await page.screenshot({
      path: path.join(out, "command-" + mode + "-filtered.png"),
    });
    await page.keyboard.press("Control+a");
    await page.keyboard.press("Backspace");
    const cleared = await commandEvidence();
    assert.equal(cleared.fieldY, first.fieldY);
    assert.equal(cleared.query, "");
    await dismiss();
    const restored = await planner.evaluate(
      (el) => document.activeElement === el,
    );
    assert.ok(restored);
    await page.screenshot({
      path: path.join(out, "command-" + mode + "-dismissed.png"),
    });
    await fs.writeFile(
      path.join(out, "command-" + mode + ".json"),
      JSON.stringify({ first, filtered, restored }),
    );
    await button("Settings").focus();
    const evidence = [];
    async function record(step) {
      evidence.push(
        await page.evaluate((step) => {
          const el = document.querySelector("dialog"),
            r = el?.getBoundingClientRect();
          return {
            step,
            time: performance.now(),
            motion: document.documentElement.dataset.motion,
            focus:
              document.activeElement?.textContent?.trim().slice(0, 40) ||
              document.activeElement?.getAttribute("aria-label"),
            bounds: r ? [r.x, r.y, r.width, r.height] : null,
            opacity: el ? getComputedStyle(el).opacity : null,
            animations:
              el?.getAnimations({ subtree: true }).map((a) => ({
                name: a.animationName,
                time: a.currentTime,
                state: a.playState,
              })) || [],
          };
        }, step),
      );
      await page.screenshot({
        path: path.join(out, "dialog-" + mode + "-" + step + ".png"),
      });
    }
    await record("before");
    await button("Settings").evaluate((el) => el.click());
    for (const t of [0, 55, 120, 195]) {
      const count = await page.locator("dialog").evaluate((el, time) => {
        const list = el.getAnimations({ subtree: true });
        for (const a of list) {
          a.pause();
          a.currentTime = time;
        }
        return list.length;
      }, t);
      if (t === 0) assert.ok(mode === "normal" ? count > 0 : count === 0);
      await record(String(t));
    }
    await page.locator("dialog").evaluate((el) => {
      for (const a of el.getAnimations({ subtree: true })) a.finish();
    });
    await record("settled");
    await dismiss();
    await record("dismissed");
    assert.ok(
      await button("Settings").evaluate((el) => document.activeElement === el),
    );
    await fs.writeFile(
      path.join(out, "dialog-" + mode + ".json"),
      JSON.stringify(evidence, null, 2),
    );
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await settings();
  // Rapid input stays ordered and never closes the modal or clears editor state.
  await page.locator(".theme-grid").evaluate((el) => {
    for (const r of el.querySelectorAll("input")) r.click();
  });
  await theme("nord");
  assert.equal(await page.locator("dialog[open]").count(), 1);
  await choose("vice");
  await page.getByLabel("Accent color").selectOption("purple");
  await page.getByLabel("Animations").selectOption("subtle");
  for (const scale of [1, 1.25, 1.5]) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: Math.floor(1280 / scale),
      height: Math.floor(800 / scale),
      deviceScaleFactor: scale,
      mobile: false,
    });
    await shot("vice", "scale-" + scale);
    await cdp.send("Emulation.clearDeviceMetricsOverride");
    await cdp.detach();
  }
  await dismiss();
  const ocrImage = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1150;
    canvas.height = 440;
    const c = canvas.getContext("2d");
    c.fillStyle = "white";
    c.fillRect(0, 0, 1150, 440);
    c.fillStyle = "black";
    c.font = "28px Segoe UI";
    for (let i = 0; i < 8; i++)
      c.fillText(
        "Observation " + i + ". A population inhabits a particular area.",
        20,
        45 + i * 48,
      );
    return canvas.toDataURL().split(",")[1];
  });
  await fs.writeFile(
    path.join(files, "Observations.png"),
    Buffer.from(ocrImage, "base64"),
  );
  await Promise.all(
    Array.from({ length: 32 }, (_, i) =>
      fs.writeFile(
        path.join(files, "Review-" + i + ".txt"),
        "Study exercise " + i,
      ),
    ),
  );
  await api("scan");
  assert.ok(
    (await api("list", { space: project.id })).docs.some(
      (d) => d.state === "pending",
    ),
  );
  await page
    .locator("footer")
    .filter({ hasText: "Recognizing text" })
    .waitFor({ timeout: 90000 });
  const waitFrames = page.evaluate(async () => {
    const deltas = [];
    let last = performance.now();
    for (let i = 0; i < 100; i++) {
      const t = await new Promise((r) => requestAnimationFrame(r));
      deltas.push(t - last);
      last = t;
    }
    deltas.sort((a, b) => a - b);
    return { p95: deltas[95], max: deltas[99] };
  });
  await page.locator(".tabs").evaluate((el) => {
    for (let i = 0; i < 4; i++)
      for (const b of el.querySelectorAll("button")) b.click();
  });
  await page
    .locator(".tabs")
    .getByRole("button", { name: "Context", exact: true })
    .click();
  await page.getByLabel("Persistent memory").fill("Appearance test");
  assert.equal(
    await page.getByLabel("Persistent memory").inputValue(),
    "Appearance test",
  );
  const focused = page.getByLabel("Persistent memory");
  const before = await focused.boundingBox();
  await page.waitForFunction(
    () =>
      !document
        .querySelector("footer")
        ?.textContent?.includes("Recognizing text"),
    null,
    { timeout: 60000 },
  );
  assert.ok(await focused.evaluate((el) => document.activeElement === el));
  assert.deepEqual(await focused.boundingBox(), before);
  const frames = await waitFrames;
  assert.ok(Number.isFinite(frames.p95));
  assert.equal((await api("appearance")).theme, "vice");
  await fs.writeFile(path.join(out, "timings.json"), JSON.stringify(frames));
  console.log(
    "PASS nine themes, previews, accent, system, motion, original image pixels, all project views, OS scaling emulation and responsive input during indexing",
    frames,
  );
}

export async function checkSetupThemes(page, artifacts) {
  const out = path.join(artifacts, "appearance");
  await fs.mkdir(out, { recursive: true });
  await page.locator("html[data-theme=matte]").waitFor();
  const button = (name) => page.getByRole("button", { name, exact: true });
  for (const id of Object.keys(registry.themes)) {
    await button("Settings").click();
    await button("Appearance").click();
    await page
      .locator(".theme-option")
      .filter({
        has: page.getByRole("radio", { name: labels.themes[id], exact: true }),
      })
      .click();
    await page.locator("html[data-theme=" + id + "]").waitFor();
    await page.keyboard.press("Escape");
    await button("New workspace").waitFor();
    await page.screenshot({
      path: path.join(out, id + "-setup.png"),
      animations: "disabled",
    });
  }
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (document.getElementById("root")?.firstElementChild) {
        window.firstMarginTheme = document.documentElement.dataset.theme;
        observer.disconnect();
      }
    });
    observer.observe(document, { subtree: true, childList: true });
  });
  await page.reload();
  await button("New workspace").waitFor();
  assert.equal(await page.evaluate(() => window.firstMarginTheme), "nord");
  assert.equal(await page.locator("dialog").count(), 0);
  console.log(
    "PASS first-run setup in nine themes and saved theme on first application render",
  );
}
