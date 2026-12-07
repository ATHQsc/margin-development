import { useState, useEffect } from "react";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { call, filename, readSource, type Doc, type Page } from "./api";
import { tr, message, anchorLabel } from "./i18n";
import { pdf } from "./extract";
export function Reader({
  doc,
  anchor,
  back,
  retry,
}: {
  doc: Doc;
  anchor: string;
  back: () => void;
  retry: () => void;
}) {
  const [pages, P] = useState<Page[]>([]),
    [n, N] = useState(Math.max(0, Number(anchor.match(/\d+/)?.[0] || 1) - 1)),
    [img, I] = useState(""),
    [err, F] = useState("");
  useEffect(() => {
    let gone = false,
      url = "";
    async function read() {
      const p = await call<Page[]>("pages", { doc: doc.id });
      if (gone) return;
      P(p);
      const ext = doc.path.split(".").pop()?.toLowerCase();
      if (!["pdf", "png", "jpg", "jpeg", "webp"].includes(ext || "")) return;
      const bytes = new Uint8Array(await readSource(doc.id));
      if (gone) return;
      if (ext === "pdf") {
        const reader = await pdf(bytes);
        try {
          const page = await reader.getPage(n + 1);
          const bounds = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({
            scale: Math.min(1.2, 2400 / Math.max(bounds.width, bounds.height)),
          });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvas, viewport }).promise;
          if (!gone) I(canvas.toDataURL());
        } finally {
          await reader.loadingTask.destroy();
        }
      } else {
        url = URL.createObjectURL(new Blob([bytes]));
        if (!gone) I(url);
      }
    }
    I("");
    F("");
    void read().catch((e) => {
      if (!gone) F(message(e));
    });
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc.id, n]);
  return (
    <>
      <button onClick={back}>
        <ArrowLeft size={16} />
        {tr("ui.library")}{" "}
      </button>
      <h2>{filename(doc.path)}</h2>
      {(err || doc.error) && (
        <p role="alert">
          {message(err || doc.error)}{" "}
          <button onClick={retry}>
            <RefreshCw size={14} />
            {tr("ui.retry")}{" "}
          </button>
        </p>
      )}
      <div className="actions">
        <button disabled={n === 0} onClick={() => N(n - 1)}>
          {tr("ui.previous")}{" "}
        </button>
        <span>{anchorLabel(pages[n]?.anchor ?? "")}</span>
        <button disabled={n + 1 >= pages.length} onClick={() => N(n + 1)}>
          {tr("ui.next")}{" "}
        </button>
      </div>
      {img && <img className="preview" alt={tr("ui.originalPage")} src={img} />}
      <p>
        {pages[n]?.confidence != null && pages[n].confidence! < 75
          ? tr("ui.reviewOcrText")
          : ""}
      </p>
      <pre>{pages[n]?.body}</pre>
    </>
  );
}
