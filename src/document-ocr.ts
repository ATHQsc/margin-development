import { TesseractEngine } from "./tesseract-engine";

type Engine = Pick<TesseractEngine, "recognize" | "close">;
export class DocumentOcr {
  private engine?: Engine;
  private closed = false;
  private busy = false;
  constructor(
    private readonly create: () => Engine = () => new TesseractEngine(),
  ) {}
  async recognize(image: HTMLCanvasElement | Blob) {
    if (this.closed || this.busy) throw Error("error.text");
    this.busy = true;
    const timer = setTimeout(() => this.close(), 180_000);
    try {
      const blob =
        image instanceof Blob
          ? image
          : await new Promise<Blob>((resolve, reject) =>
              image.toBlob((result) =>
                result ? resolve(result) : reject(Error("error.text")),
              ),
            );
      if (this.closed) throw Error("error.text");
      this.engine ??= this.create();
      return await this.engine.recognize(blob);
    } catch (error) {
      this.close();
      throw error;
    } finally {
      clearTimeout(timer);
      this.busy = false;
    }
  }
  close() {
    this.closed = true;
    this.engine?.close();
    this.engine = undefined;
  }
}
