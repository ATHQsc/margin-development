import { test, expect } from "vitest";
import en from "./locales/en.json";
import ro from "./locales/ro.json";
import { tr } from "./i18n";
function keys(tree: object, prefix = ""): string[] {
  return Object.entries(tree)
    .flatMap(([k, v]) =>
      typeof v === "string" ? [prefix + k] : keys(v, prefix + k + "."),
    )
    .sort();
}
test("every translation key is covered, including Romanian few plurals", () => {
  expect(keys(ro).filter((k) => !k.endsWith("_few"))).toEqual(keys(en));
  for (const k of keys(en).filter((k) => k.endsWith("_one")))
    expect(keys(ro)).toContain(k.replace(/_one$/, "_few"));
  expect(
    tr("workspace.searchIn", { query: "țări", name: "Biology" }),
  ).toContain("țări");
});

test("each UI and backend message identifier resolves in English", () => {
  const sources = import.meta.glob(
    ["./*.tsx", "./i18n.ts", "../src-tauri/src/*.rs"],
    { query: "?raw", import: "default", eager: true },
  );
  const catalog = new Set(keys(en));
  for (const [file, source] of Object.entries(sources)) {
    for (const [, key] of String(source).matchAll(
      /"(ui\.[A-Za-z]+|workspace\.[A-Za-z]+|settings\.[A-Za-z]+|overview\.[A-Za-z]+|error\.[A-Za-z]+)"/g,
    )) {
      expect(
        catalog.has(key) || catalog.has(key + "_other"),
        file + " " + key,
      ).toBe(true);
    }
  }
});
