import { message, tr, locale } from "./i18n";
import { useEffect, useState } from "react";
import { call } from "./api";
export function Backups({ restored }: { restored: () => void }) {
  const [items, S] = useState<string[]>([]),
    [selection, A] = useState(""),
    [status, M] = useState(""),
    [busy, B] = useState(false);
  const load = () => call<string[]>("backups").then(S);
  useEffect(() => {
    load().catch((e) => M(message(e)));
  }, []);
  async function act(restore: boolean) {
    B(true);
    try {
      if (restore) {
        await call("restoreBackup", { name: selection, confirm: true });
        restored();
      } else {
        await call("backup");
        M(tr("ui.backupSaved"));
      }
      A("");
      await load();
    } catch (e) {
      M(message(e));
    } finally {
      B(false);
    }
  }
  return (
    <>
      <p>{tr("ui.backupsIncludeTheIndexWorkspaceMemoryMaterials")} </p>
      <button disabled={busy} onClick={() => act(false)}>
        {tr("ui.createBackup")}{" "}
      </button>
      {items.map((i) => (
        <button className="row" key={i} onClick={() => A(i)}>
          {new Date(Number(i.split("-")[1]) * 1000).toLocaleString(locale())}
        </button>
      ))}
      {selection && (
        <div>
          <p>{tr("ui.restoreThisBackupYourCurrentLibraryWill")} </p>
          <button disabled={busy} onClick={() => act(true)}>
            {tr("ui.restoreBackup")}{" "}
          </button>
        </div>
      )}
      <p role="status">{status}</p>
    </>
  );
}
