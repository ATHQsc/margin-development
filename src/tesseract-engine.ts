// The pinned Tesseract.js 7 browser worker protocol is implemented in
// tesseract.js/src/createWorker.js. Holding the browser Worker directly lets
// Margin cancel a failing initialization as well as an in-flight page.
export class TesseractEngine {
  private readonly worker: Worker;
  private readonly ready: Promise<unknown>;
  private seq = 0;
  private resolve?: (value: unknown) => void;
  private reject?: (reason: Error) => void;
  private closed = false;
  constructor() {
    const assets = new URL("/runtime/", location.href).href;
    this.worker = new Worker(assets + "worker.min.js", {
      name: "margin-document-ocr",
    });
    this.worker.onmessage = ({ data }) => {
      if (data.jobId !== String(this.seq) || data.status === "progress") return;
      if (data.status === "resolve") this.resolve?.(data.data);
      else this.close();
    };
    this.worker.onerror = () => this.close();
    this.worker.onmessageerror = () => this.close();
    this.ready = (async () => {
      await this.job("load", {
        options: {
          lstmOnly: true,
          corePath: assets + "tesseract-core-lstm.wasm.js",
        },
      });
      await this.job("loadLanguage", {
        langs: "ron+eng",
        options: { langPath: assets, lstmOnly: true, gzip: true },
      });
      await this.job("initialize", { langs: "ron+eng", oem: 1, config: {} });
    })();
  }
  private job(
    action: string,
    payload: unknown,
    transfer: Transferable[] = [],
  ): Promise<unknown> {
    if (this.closed) return Promise.reject(Error("error.text"));
    return new Promise((resolve, reject) => {
      this.resolve = resolve;
      this.reject = reject;
      this.worker.postMessage(
        { workerId: "document", jobId: String(++this.seq), action, payload },
        transfer,
      );
    });
  }
  async recognize(blob: Blob) {
    await this.ready;
    const image = new Uint8Array(await blob.arrayBuffer());
    const data = await this.job(
      "recognize",
      { image, options: {}, output: { text: true } },
      [image.buffer],
    );
    if (
      !data ||
      typeof data !== "object" ||
      !("text" in data) ||
      typeof data.text !== "string" ||
      !("confidence" in data) ||
      typeof data.confidence !== "number"
    )
      throw Error("error.text");
    return { body: data.text, confidence: data.confidence };
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    this.worker.terminate();
    this.reject?.(Error("error.text"));
    this.resolve = undefined;
    this.reject = undefined;
  }
}
