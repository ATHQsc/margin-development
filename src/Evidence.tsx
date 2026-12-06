import { message, anchorLabel, tr } from "./i18n";
import { useEffect, useState } from "react";
import { call, filename, type Doc, type Hit } from "./api";
type Link = {
  doc: string;
  anchor: string;
  path: string;
  quote: string;
  stale: boolean;
};
export function Evidence({
  space,
  id,
  docs,
  open,
}: {
  space: string;
  id: string;
  docs: Doc[];
  open: (d: Doc, anchor: string) => void;
}) {
  const [q, Q] = useState(""),
    [hits, H] = useState<Hit[]>([]),
    [links, L] = useState<Link[]>([]),
    [error, F] = useState("");
  const reload = () => call<Link[]>("evidence", { id, space }).then(L);
  useEffect(() => {
    reload().catch((e) => F(message(e)));
  }, [id, space, docs]);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (!q.trim()) {
        H([]);
        return;
      }
      call<Hit[]>("search", { space, query: q })
        .then((r) => {
          if (active) H(r);
        })
        .catch((e) => {
          if (active) F(message(e));
        });
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, space]);
  return (
    <details>
      <summary>
        {tr("ui.sources")}
        {links.length})
      </summary>
      <label>
        {tr("ui.findAPassage")}{" "}
        <input value={q} onChange={(e) => Q(e.target.value)} />
      </label>
      {hits.map((h, i) => (
        <button
          className="row"
          key={i}
          onClick={async () => {
            try {
              await call("attach", { id, space, doc: h.doc, anchor: h.anchor });
              Q("");
              await reload();
            } catch (e) {
              F(message(e));
            }
          }}
        >
          <span>
            <b>
              {tr("ui.linkPassage")} {anchorLabel(h.anchor)}
            </b>
            <small>{h.text}</small>
          </span>
        </button>
      ))}
      {links.map((l, i) => (
        <div key={i}>
          <p>
            {filename(l.path)} · {anchorLabel(l.anchor)}
            {l.stale ? " " + tr("ui.sourceChangedOrUnavailable") : ""}
          </p>
          <blockquote>{l.quote}</blockquote>
          <button
            disabled={l.stale || !docs.some((d) => d.id === l.doc)}
            onClick={() =>
              open(
                docs.find((d) => d.id === l.doc)!,
                l.anchor,
              )
            }
          >
            {tr("ui.openPassage")}{" "}
          </button>
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
