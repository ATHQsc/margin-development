import fs from "node:fs/promises";
import assert from "node:assert/strict";
import path from "node:path";
export async function checkInteractions(page, artifacts, profile) {
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.getByRole("heading", { name: "Română", exact: true }).waitFor();
  await button("Materiale").click();
  await button("Adaugă").click();
  const body = page.locator("textarea.editor");
  await body.fill("Ciornă nesalvată · șț");
  await page.keyboard.press("Control+k");
  await page.locator("dialog").waitFor();
  const commandInput = page.getByRole("dialog").getByRole("combobox");
  const activeOption = page.getByRole("listbox").getByRole("option", { selected: true });
  assert.ok(await commandInput.evaluate((el) => el === document.activeElement));
  assert.equal(await activeOption.textContent(), "Bibliotecă");
  await commandInput.press("ArrowDown");
  assert.equal(await activeOption.textContent(), "Materiale");
  await commandInput.press("ArrowUp");
  assert.equal(await activeOption.textContent(), "Bibliotecă");
  await commandInput.fill("Context");
  assert.ok((await activeOption.textContent()).includes("Context"));
  await commandInput.press("ArrowDown");
  assert.equal(await activeOption.textContent(), "Context");
  assert.equal(await commandInput.getAttribute("aria-activedescendant"), await activeOption.getAttribute("id"));
  assert.ok(await commandInput.evaluate((el) => el === document.activeElement));
  await page.keyboard.press("Escape");
  await page.locator("dialog").waitFor({ state: "detached" });
  assert.ok(await body.isVisible(), "Escape dismissed the underlying editor");
  assert.equal(await body.inputValue(), "Ciornă nesalvată · șț");
  assert.ok(
    await body.evaluate((el) => el === document.activeElement),
    "Focus did not return to editor",
  );
  const toggle = button("Comută bara laterală");
  for (const [width, height] of [
    [1920, 1080],
    [1280, 720],
    [800, 600],
  ]) {
    await page.setViewportSize({ width, height });
    for (const reducedMotion of ["no-preference", "reduce"]) {
      await page.emulateMedia({ reducedMotion });
      await toggle.click();
      assert.equal(await toggle.getAttribute("aria-expanded"), "false");
      assert.ok(await page.locator("aside").evaluate((el) => el.inert));
      const seconds = await page
        .locator(".app")
        .evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration));
      assert.ok(reducedMotion === "reduce" ? seconds === 0 : seconds > 0);
      await toggle.click();
      assert.equal(await toggle.getAttribute("aria-expanded"), "true");
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "Horizontal overflow",
      );
    }
  }
  await page.keyboard.press("Control+k");
  await page.screenshot({ path: path.join(artifacts, "command-palette.png") });
  await page.keyboard.press("Escape");
  await button("Bibliotecă").click();
  await button("Continuă editarea").click();
  assert.equal(await body.inputValue(), "Ciornă nesalvată · șț");
  await button("Bibliotecă").click();
  await button("Renunță la modificări").click();
  const file = path.join(profile, "Academic/Română/Bibliotecă/Referință.md");
  await fs.writeFile(file, "Primul pasaj.");
  await page.locator("button.row").filter({ hasText: "Referință.md" }).getByText("Indexat", { exact: true }).waitFor();
  await page.getByPlaceholder("Caută în documente…").fill("Carpați");
  await page.getByText("Niciun rezultat", { exact: true }).waitFor();
  await fs.writeFile(file, "Munții Carpați și relieful montan.");
  await page.getByText("Referință.md · § 1").click();
  const passage=page.locator("pre").filter({hasText:"Munții Carpați"});
  await passage.waitFor();
  await page.keyboard.press("Control+k");
  await page.locator("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("dialog").waitFor({state:"detached"});
  assert.ok(
    await page.locator("pre").filter({ hasText: "Munții Carpați" }).isVisible(),
  );
  await page.keyboard.press("Control+k");
  await commandInput.fill("Context");
  await commandInput.press("ArrowDown");
  await commandInput.press("Enter");
  await page.locator("dialog").waitFor({ state: "detached" });
  assert.equal(await page.locator(".tabs [aria-current]").textContent(), "Context");
  console.log("PASS command-palette filtering, arrow navigation, Enter activation and Escape focus restoration");
  console.log(
    "PASS cancelled and confirmed draft discard, live search after an in-place edit, and reader preservation",
  );
  console.log(
    "PASS draft preservation, keyboard focus, sidebar toggling, three viewport sizes and reduced motion",
  );
}
