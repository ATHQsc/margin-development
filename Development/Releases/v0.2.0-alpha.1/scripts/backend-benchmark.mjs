// Only the five small source templates exist outside the private Rust fixture.
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { Document, Paragraph, Packer } from "docx";
import { PDFDocument } from "pdf-lib";

const templates = await mkdtemp(path.join(os.tmpdir(), "margin-stress-"));
try {
  const phrase =
    "Academic evidence about photosynthesis and coastal ecosystems.";
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
    "base64",
  );
  await writeFile(path.join(templates, "sample.png"), png);
  const doc = new Document({
    sections: [{ children: [new Paragraph(phrase)] }],
  });
  await writeFile(
    path.join(templates, "sample.docx"),
    await Packer.toBuffer(doc),
  );
  for (const scanned of [false, true]) {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage();
    if (scanned)
      page.drawImage(await pdf.embedPng(png), { width: 64, height: 64 });
    else page.drawText(phrase, { x: 30, y: 500, size: 12 });
    await writeFile(
      path.join(templates, scanned ? "scan.pdf" : "sample.pdf"),
      await pdf.save(),
    );
  }
  const run = spawnSync(
    "cargo",
    [
      "test",
      "--locked",
      "--offline",
      "--manifest-path",
      "src-tauri/Cargo.toml",
      "checks::library_stress",
      "--",
      "--exact",
      "--ignored",
      "--nocapture",
    ],
    {
      env: { ...process.env, MARGIN_STRESS_TEMPLATES: templates },
      stdio: "inherit",
      windowsHide: true,
    },
  );
  if (run.error) throw run.error;
  process.exitCode = run.status ?? 1;
} finally {
  await rm(templates, { recursive: true, force: true });
}
