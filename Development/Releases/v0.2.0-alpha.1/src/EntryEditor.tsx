import React from "react";
import { ArrowLeft } from "lucide-react";
import { Evidence } from "./Evidence";
import { exportEntry } from "./export";
import { call, type Entry, type Doc } from "./api";
import { displayDate, label, tr } from "./i18n";
const MathPreview = React.lazy(() => import("./MathPreview"));
export const steps = [
  "Materiale lipsă",
  "Materiale disponibile",
  "Materiale pregătite",
  "În studiu",
  "Recapitulat",
  "Evaluat",
];
export function EntryEditor({
  edit,
  project,
  format,
  docs,
  change,
  back,
  save,
  open,
  openSource,
  run,
  notify,
}: {
  edit: Entry;
  project: string;
  format?: string;
  docs: Doc[];
  change: (e: Entry) => void;
  back: () => void;
  save: () => void;
  open: (dialog: string, value?: string) => void;
  openSource: (doc: Doc, anchor: string) => void;
  run: (fn: () => Promise<unknown>) => Promise<void>;
  notify: (msg: string) => void;
}) {
  const tab = edit.kind;
  return (
    <>
      <div className="toolbar">
        <button onClick={back}>
          <ArrowLeft size={16} />
          {tr("ui.back")}{" "}
        </button>
        <button className="primary" onClick={save}>
          {tr("ui.save")}{" "}
        </button>
      </div>
      <label>
        {tr("ui.title")}{" "}
        <input
          value={edit.title}
          onChange={(e) => change({ ...edit, title: e.target.value })}
        />
      </label>
      {tab === "Programă" ? (
        <label>
          {tr("ui.status")}{" "}
          <select
            value={edit.body}
            onChange={(e) => change({ ...edit, body: e.target.value })}
          >
            {steps.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
        </label>
      ) : tab === "Planificare" ? (
        <label>
          {tr("ui.dateAndTime")}{" "}
          <input
            type="datetime-local"
            value={edit.body}
            onChange={(e) => change({ ...edit, body: e.target.value })}
          />
        </label>
      ) : (
        <label>
          {tab === "Conversații"
            ? tr("ui.conversationContext")
            : tr("ui.content")}
          <textarea
            className="editor"
            aria-label={tr(
              tab === "Conversații" ? "ui.conversationContext" : "ui.content",
            )}
            value={edit.body}
            onChange={(e) => change({ ...edit, body: e.target.value })}
          />
        </label>
      )}
      {tab === "Materiale" && edit.body.includes("$") && (
        <React.Suspense fallback={null}>
          <MathPreview body={edit.body} />
        </React.Suspense>
      )}
      <div className="actions">
        {tab === "Materiale" &&
          (format === "pdf" ? ["pdf", "docx"] : ["docx", "pdf"]).map((fmt) => (
            <button
              key={fmt}
              onClick={() =>
                run(async () =>
                  notify(
                    tr("ui.exportedTo") +
                      " " +
                      (await exportEntry(project, edit, fmt)),
                  ),
                )
              }
            >
              {tr("ui.export")} {fmt.toUpperCase()}
            </button>
          ))}
        {edit.id && (
          <Evidence
            space={project}
            id={edit.id}
            docs={docs}
            open={openSource}
          />
        )}
        {edit.id && (
          <>
            <button
              onClick={() =>
                run(async () => {
                  const versions = await call<
                    { saved: string; body: string; title: string }[]
                  >("versions", { space: project, id: edit.id });
                  open(
                    "Istoric",
                    versions
                      .map(
                        (x) =>
                          displayDate(x.saved.replace(" ", "T") + "Z") +
                          " · " +
                          x.title +
                          "\n" +
                          x.body,
                      )
                      .join("\n\n") || tr("ui.firstVersion"),
                  );
                })
              }
            >
              {tr("ui.versionHistory")}{" "}
            </button>
            <button onClick={() => open("Șterge înregistrarea")}>
              {tr("ui.delete")}{" "}
            </button>
          </>
        )}
      </div>
    </>
  );
}
