import { mkdir, cp, readdir, copyFile, writeFile } from "node:fs/promises";
const out = "public/runtime";
await mkdir(out, { recursive: true });
for (const lang of ["ron", "eng"])
  await copyFile(
    "node_modules/@tesseract.js-data/" +
      lang +
      "/4.0.0_best_int/" +
      lang +
      ".traineddata.gz",
    out + "/" + lang + ".traineddata.gz",
  );
for (const [source, dest] of [
  ["tesseract.js/dist/worker.min.js", "worker.min.js"],
  [
    "tesseract.js-core/tesseract-core-lstm.wasm.js",
    "tesseract-core-lstm.wasm.js",
  ],
  ["dejavu-fonts-ttf/ttf/DejaVuSans.ttf", "regular.ttf"],
])
  await copyFile("node_modules/" + source, out + "/" + dest);
for (const folder of ["cmaps", "wasm", "standard_fonts", "iccs"])
  await cp("node_modules/pdfjs-dist/" + folder, out + "/" + folder, {
    recursive: true,
  });
const notices = [];
async function collect(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name.startsWith(".")) continue;
    const p = dir + "/" + e.name;
    if (e.name.startsWith("@")) {
      await collect(p);
      continue;
    }
    for (const f of await readdir(p)) {
      if (/^(license|copying|notice)(\.(md|txt))?$/i.test(f)) {
        const { readFile } = await import("node:fs/promises");
        notices.push(p + "\n" + (await readFile(p + "/" + f, "utf8")));
      }
    }
  }
}
await collect("node_modules");
await writeFile(out + "/THIRD-PARTY.txt", notices.join("\n\n"));
