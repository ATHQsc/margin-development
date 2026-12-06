import { message, tr, label, displayDate, num, locale } from "./i18n";
import { useEffect, useState } from "react";
import { call, type Space } from "./api";
type Overview = {
  name: string;
  id: string;
  total: number;
  ready: number;
  errors: number;
  materials: number;
  prepared: number;
  assessed: number;
  topics: number;
};
type EventRow = { path: string; event: string; at: string };
type Deadline = { title: string; body: string; name: string };
export function Dashboard({
  spaces,
  go,
}: {
  spaces: Space[];
  go: (id: string) => void;
}) {
  const [activity, setActivity] = useState<EventRow[]>([]);
  const [counts, C] = useState<Overview[]>([]),
    [deadlines, D] = useState<Deadline[]>([]),
    [error, F] = useState("");
  useEffect(() => {
    let active = true;
    call<{ counts: Overview[]; deadlines: Deadline[]; activity: EventRow[] }>(
      "overview",
      {
        now: new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 16),
      },
    )
      .then((v) => {
        if (active) {
          C(v.counts);
          setActivity(v.activity);
          D(v.deadlines);
        }
      })
      .catch((e) => {
        if (active) F(message(e));
      });
    return () => {
      active = false;
    };
  }, [spaces]);
  return (
    <>
      <h1>{tr("ui.overview")}</h1>
      {error && <p role="alert">{error}</p>}
      <h2>{tr("ui.activeWorkspaces")}</h2>
      {counts.map((c) => (
        <button key={c.id} className="row" onClick={() => go(c.id)}>
          <span>
            <b>{c.name}</b>
            <small>
              {tr("overview.index", {
                ready: num(c.ready),
                total: num(c.total),
              })}{" "}
              · {tr("overview.materials", { count: c.materials })} ·{" "}
              {tr("overview.topics", {
                assessed: num(c.assessed),
                total: num(c.topics),
              })}
            </small>
          </span>
          {c.errors > 0 && (
            <small>{tr("overview.errors", { count: c.errors })}</small>
          )}
        </button>
      ))}
      <h2>{tr("ui.upcomingSessions")}</h2>
      {deadlines.length ? (
        deadlines.map((d, i) => (
          <div className="row" key={i}>
            <span>
              <b>{d.title}</b>
              <small>
                {d.name} · {displayDate(d.body)}
              </small>
            </span>
          </div>
        ))
      ) : (
        <p>{tr("ui.noUpcomingSessions")}</p>
      )}
      <details>
        <summary>{tr("ui.recentActivity")}</summary>
        {activity.map((a, i) => (
          <div className="row" key={i}>
            <span>
              <b>{label(a.event)}</b>
              <small>
                {a.path.split(/[\\/]/).pop()} ·{" "}
                {new Date(a.at.replace(" ", "T") + "Z").toLocaleString(
                  locale(),
                )}
              </small>
            </span>
          </div>
        ))}
      </details>
    </>
  );
}
