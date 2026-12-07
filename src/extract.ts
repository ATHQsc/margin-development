import { checkDocx, splitSections } from "./documents";
import { DocumentOcr } from "./document-ocr";
import { readSource } from "./api";
import { call, type Doc, type Page } from "./api";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
const assets = new URL("/runtime/", location.href).href;
export async function pdf(bytes: Uint8Array) {
  const lib = await import("pdfjs-dist");
  lib.GlobalWorkerOptions.workerSrc = pdfWorker;
  return lib.getDocument({
    data: bytes,
    wasmUrl: assets + "wasm/",
    cMapUrl: assets + "cmaps/",
    standardFontDataUrl: assets + "standard_fonts/",
    iccUrl: assets + "iccs/",
  }).promise;
}
export async function extract(
  file: Doc,
  data: Uint8Array<ArrayBuffer>,
  onOcr?: () => void,
  signal?: AbortSignal,
): Promise<Page[]> {
  signal?.throwIfAborted();
  const ocr = new DocumentOcr();
  const stop = () => ocr.close();
  signal?.addEventListener("abort", stop, { once: true });
  try {
    return await extractDocument(file, data, ocr, onOcr, signal);
  } finally {
    signal?.removeEventListener("abort", stop);
    ocr.close();
  }
}
async function extractDocument(
  file: Doc,
  data: Uint8Array<ArrayBuffer>,
  ocr: DocumentOcr,
  onOcr?: () => void,
  signal?: AbortSignal,
): Promise<Page[]> {
  const ext = file.path.split(".").pop()?.toLowerCase();
  if (ext === "pdf") {
    const reader = await pdf(data);
    try {
      if (reader.numPages > 1500) throw Error("error.pdf");
      const pages: Page[] = [];
      for (let i = 1; i <= reader.numPages; i++) {
        signal?.throwIfAborted();
        const page = await reader.getPage(i);
        const content = await page.getTextContent();
        const body = content.items
          .map((x) => ("str" in x ? x.str + (x.hasEOL ? "\n" : " ") : ""))
          .join("")
          .trim();
        const anchor = "p. " + i;
        if (body.length >= 30) {
          pages.push({ anchor, body });
          continue;
        }
        const initial = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({
          scale: Math.min(2, 2400 / Math.max(initial.width, initial.height)),
        });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        try {
          await page.render({ canvas, viewport }).promise;
          signal?.throwIfAborted();
          onOcr?.();
          pages.push({ anchor, ...(await ocr.recognize(canvas)) });
        } finally {
          canvas.width = 0;
          page.cleanup();
        }
      }
      return pages;
    } finally {
      await reader.loadingTask.destroy();
    }
  }
  if (["jpg", "jpeg", "png", "webp"].includes(ext || "")) {
    onOcr?.();
    return [{ anchor: "Imagine", ...(await ocr.recognize(new Blob([data]))) }];
  }
  if (ext === "docx") checkDocx(data);
  const text =
    ext === "docx"
      ? (
          await (
            await import("mammoth")
          ).extractRawText({ arrayBuffer: data.buffer })
        ).value
      : new TextDecoder().decode(data);
  return splitSections(text);
}
const retryAfter = new Map<string, number>();
export async function indexNext(
  onStart: (id: string, stage: "processing" | "ocr") => void,
  signal?: AbortSignal,
) {
  for (const [id, time] of retryAfter) {
    if (time <= Date.now()) retryAfter.delete(id);
  }
  const doc = await call<Doc | null>("next", {
    deferred: [...retryAfter.keys()],
  });
  if (!doc) return false;
  if (signal?.aborted) return false;
  onStart(doc.id, "processing");
  try {
    const { hash, known } = await call<{ hash: string; known: boolean }>(
      "hash",
      { doc: doc.id },
    );
    if (!known) {
      const data = new Uint8Array(await readSource(doc.id));
      const pages = await extract(
        doc,
        data,
        () => onStart(doc.id, "ocr"),
        signal,
      );
      if (signal?.aborted) return false;
      if (!pages.some((p) => p.body.trim())) throw Error("error.text");
      await call("index", { doc: doc.id, hash, pages });
    }
  } catch (e) {
    if (signal?.aborted) return false;
    if (
      String(e).includes("error.copying") ||
      String(e).includes("error.changed")
    ) {
      retryAfter.set(doc.id, Date.now() + 5000);
      return true;
    }
    await call("error", { doc: doc.id, error: String(e) });
  }
  return true;
}
