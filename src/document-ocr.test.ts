import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { DocumentOcr } from "./document-ocr";
const jobs: string[] = [];
const terminate = vi.fn();
let failed = "",
  stalled = "";
beforeEach(() => {
  jobs.length = 0;
  terminate.mockClear();
  failed = "";
  stalled = "";
  vi.stubGlobal("location", { href: "http://localhost/" });
  vi.stubGlobal(
    "Worker",
    class {
      terminate = terminate;
      onmessage?: (event: unknown) => void;
      postMessage({ action, jobId }: { action: string; jobId: string }) {
        jobs.push(action);
        if (action !== stalled)
          queueMicrotask(() =>
            this.onmessage?.({
              data: {
                jobId,
                status: action === failed ? "reject" : "resolve",
                data:
                  action === "recognize"
                    ? { text: "Română", confidence: 98 }
                    : {},
              },
            }),
          );
      }
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
describe("document OCR", () => {
  it("initializes once, serializes pages, then releases the engine", async () => {
    const doc = new DocumentOcr(),
      first = doc.recognize(new Blob());
    await expect(doc.recognize(new Blob())).rejects.toThrow();
    expect((await first).body).toBe("Română");
    await doc.recognize(new Blob());
    doc.close();
    expect(jobs).toEqual([
      "load",
      "loadLanguage",
      "initialize",
      "recognize",
      "recognize",
    ]);
    expect(terminate).toHaveBeenCalledTimes(1);
  });
  it.each(["loadLanguage", "recognize"])(
    "disposes a failed %s and isolates the next document",
    async (stage) => {
      failed = stage;
      await expect(new DocumentOcr().recognize(new Blob())).rejects.toThrow(
        "error.text",
      );
      failed = "";
      const next = new DocumentOcr();
      expect((await next.recognize(new Blob())).confidence).toBe(98);
      next.close();
      expect(terminate).toHaveBeenCalledTimes(2);
    },
  );
  it("cancels model loading and cannot reopen the closed document", async () => {
    stalled = "load";
    const doc = new DocumentOcr();
    const pending = doc.recognize(new Blob());
    doc.close();
    await expect(pending).rejects.toThrow();
    await expect(doc.recognize(new Blob())).rejects.toThrow();
    expect(terminate).toHaveBeenCalledTimes(1);
  });
  it("bounds a stalled operation", async () => {
    vi.useFakeTimers();
    stalled = "load";
    const doc = new DocumentOcr();
    const pending = expect(doc.recognize(new Blob())).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(180_000);
    await pending;
    expect(terminate).toHaveBeenCalledTimes(1);
  });
});
