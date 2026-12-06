import {
  mkdir,
  cp,
  readdir,
  copyFile,
  readFile,
  writeFile,
} from "node:fs/promises";
const out = "public/runtime";
const models = ["ron", "eng"];
const workerNotice = "worker.min.js.LICENSE.txt";
await mkdir(out, { recursive: true });
for (const lang of models)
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
  ["tesseract.js/dist/" + workerNotice, workerNotice],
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
const notices = [
  "Tesseract.js OCR worker\n" +
    (await readFile(out + "/" + workerNotice, "utf8")),
  "English and Romanian Tesseract OCR models (4.0.0_best_int)\n" +
    "https://github.com/naptha/tessdata\n" +
    "Integerized from https://github.com/tesseract-ocr/tessdata_best\n" +
    "The trained models are distributed under the Apache License, Version 2.0.\n" +
    (await readFile("node_modules/tesseract.js/LICENSE.md", "utf8")),
];
for (const lang of models) {
  const pkg = JSON.parse(
    await readFile(
      "node_modules/@tesseract.js-data/" + lang + "/package.json",
      "utf8",
    ),
  );
  notices.push(
    pkg.name +
      " " +
      pkg.version +
      " (npm packaging)\n" +
      pkg.license +
      "\n" +
      pkg.homepage,
  );
}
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
        notices.push(p + "\n" + (await readFile(p + "/" + f, "utf8")));
      }
    }
  }
}
await collect("node_modules");
await writeFile(out + "/THIRD-PARTY.txt", notices.join("\n\n"));
