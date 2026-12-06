import { message, tr } from "./i18n";
import { useState } from "react";
import { call, filename, type Doc, type Page } from "./api";
export function CurriculumImport({
  docs,
  space,
  done,
}: {
  docs: Doc[];
  space: string;
  done: () => void;
}) {
  const [source, S] = useState(""),
    [items, I] = useState<
      { title: string; anchor: string; selected: boolean }[]
    >([]),
    [err, F] = useState(""),
    [busy, B] = useState(false);
  async function read(id: string) {
    S(id);
    I([]);
    if (!id) return;
    try {
      const pages = await call<Page[]>("pages", { doc: id });
      I(
        pages
          .flatMap((p) =>
            p.body
              .split(/\n+/)
              .map((t) => t.trim())
              .filter((t) => t.length >= 4 && t.length <= 220)
              .map((title) => ({ title, selected: false, anchor: p.anchor })),
          )
          .slice(0, 250),
      );
    } catch (e) {
      F(message(e));
    }
  }
  async function save() {
    B(true);
    try {
      await call("curriculumImport", {
        space,
        doc: source,
        topics: items.filter((i) => i.selected),
      });
      I([]);
      S("");
      done();
    } catch (e) {
      F(message(e));
    } finally {
      B(false);
    }
  }
  return (
    <details>
      <summary>{tr("ui.importCurriculumFromADocument")}</summary>
      <label>
        {tr("ui.sourceDocument")}{" "}
        <select value={source} onChange={(e) => read(e.target.value)}>
          <option value="">{tr("ui.chooseADocument")}</option>
          {docs
            .filter((d) => d.state === "ready")
            .map((d) => (
              <option key={d.id} value={d.id}>
                {filename(d.path)}
              </option>
            ))}
        </select>
      </label>
      {source && <p>{tr("ui.selectRequirementsFromTheExtractedText")}</p>}
      {items.map((i, n) => (
        <label className="checkbox" key={n}>
          <input
            type="checkbox"
            checked={i.selected}
            onChange={(e) =>
              I(
                items.map((x, j) =>
                  n === j ? { ...x, selected: e.target.checked } : x,
                ),
              )
            }
          />
          {i.title}
        </label>
      ))}
      {source && (
        <button
          disabled={busy || !items.some((i) => i.selected)}
          onClick={save}
        >
          {tr("ui.importSelection")}{" "}
        </button>
      )}
      {err && <p role="alert">{err}</p>}
    </details>
  );
}
