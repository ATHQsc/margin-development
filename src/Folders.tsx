import { locale, message, tr } from "./i18n";
import { useEffect, useState } from "react";
import { call } from "./api";
export function Folders({
  space,
  initialPath,
  onFilter,
}: {
  space: string;
  initialPath: string;
  onFilter: (path: string) => void;
}) {
  const [dirs, D] = useState<{ path: string; id: string }[]>([]),
    [path, P] = useState(initialPath),
    [name, N] = useState(""),
    [destination, T] = useState(""),
    [error, F] = useState(""),
    [confirm, C] = useState(false);
  async function run(operation: string) {
    try {
      F("");
      const list = await call<typeof dirs>("folders", {
        space,
        operation,
        path,
        name,
        destination,
        confirm,
      });
      D(list);
      if (operation !== "list") {
        N("");
        P("");
        C(false);
        await call("scan");
      }
    } catch (e) {
      F(message(e));
    }
  }
  useEffect(() => {
    void run("list");
  }, [space]);
  const sorted = [...dirs].sort((a, b) =>
    a.path.localeCompare(b.path, locale(), { numeric: true }),
  );
  return (
    <>
      <label>
        {tr("ui.folder")}{" "}
        <select
          value={path}
          onChange={(e) => {
            P(e.target.value);
            C(false);
          }}
        >
          <option value="">{tr("ui.entireWorkspace")}</option>
          {sorted.map((d) => (
            <option key={d.id} value={d.path}>
              {d.path}
            </option>
          ))}
        </select>
      </label>
      <button onClick={() => onFilter(path)}>{tr("ui.showDocuments")}</button>
      <label>
        {tr("ui.folderName")}{" "}
        <input value={name} onChange={(e) => N(e.target.value)} />
      </label>
      <div className="actions">
        <button disabled={!name} onClick={() => run("new")}>
          {tr("ui.createSubfolder")}{" "}
        </button>
        <button disabled={!name || !path} onClick={() => run("rename")}>
          {tr("ui.rename")}{" "}
        </button>
      </div>
      {path && (
        <>
          <label>
            {tr("ui.moveTo")}{" "}
            <select value={destination} onChange={(e) => T(e.target.value)}>
              <option value="">{tr("ui.workspaceRoot")}</option>
              {sorted
                .filter(
                  (d) => d.path !== path && !d.path.startsWith(path + "\\"),
                )
                .map((d) => (
                  <option key={d.id}>{d.path}</option>
                ))}
            </select>
          </label>
          <button onClick={() => run("move")}>{tr("ui.moveFolder")}</button>
          <button
            className="danger"
            onClick={() => (confirm ? run("delete") : C(true))}
          >
            {confirm
              ? tr("ui.confirmDeletionOfEmptyFolder")
              : tr("ui.deleteEmptyFolder")}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
