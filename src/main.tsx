import { CommandPalette } from "./CommandPalette";
import { useTranslation } from "react-i18next";
import {
  message,
  anchorLabel,
  tr,
  num,
  label,
  displayDate,
  locale,
  setLocale,
} from "./i18n";
import { AppearanceSettings } from "./AppearanceSettings";
import { initializeAppearance, revealWindow } from "./appearance";
import { Profile } from "./Profile";
import { readSource, changed } from "./api";
import { Evidence } from "./Evidence";
import { CurriculumImport } from "./CurriculumImport";
import { Folders } from "./Folders";
import { Dashboard } from "./Dashboard";
import { Backups } from "./Backups";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  FolderOpen,
  Search,
  Plus,
  ChevronRight,
  Layers3,
  MoreHorizontal,
  Archive,
  PanelLeft,
  FileText,
  NotebookPen,
  SlidersHorizontal,
  CalendarDays,
  LibraryBig,
  X,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";
import {
  call,
  filename,
  type Snapshot,
  type Doc,
  type Entry,
  type Page,
  type Hit,
} from "./api";
import { indexNext, pdf } from "./extract";
import { exportEntry } from "./export";
import "./style.css";
const tabs = [
  "Bibliotecă",
  "Materiale",
  "Context",
  "Programă",
  "Planificare",
  "Conversații",
];
const MathPreview = React.lazy(() => import("./MathPreview"));
function ProjectTabs({
  active,
  select,
}: {
  active: string;
  select: (id: string) => void;
}) {
  const bar = useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const el = bar.current!;
    const button = el.querySelector<HTMLButtonElement>(
      '[aria-current="page"]',
    )!;
    const align = () => {
      el.style.setProperty("--tab-left", button.offsetLeft + "px");
      el.style.setProperty("--tab-width", String(button.offsetWidth));
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(el);
    el.querySelectorAll("button").forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [active]);
  return (
    <div className="tabs" ref={bar}>
      {tabs.map((id) => (
        <button
          key={id}
          aria-current={active === id ? "page" : undefined}
          onClick={() => {
            if (id !== active) select(id);
          }}
        >
          {label(id)}
        </button>
      ))}
      <span className="tab-indicator" aria-hidden="true" />
    </div>
  );
}
const steps = [
  "Materiale lipsă",
  "Materiale disponibile",
  "Materiale pregătite",
  "În studiu",
  "Recapitulat",
  "Evaluat",
];
function App() {
  useTranslation();
  React.useLayoutEffect(revealWindow, []);
  const [settingsPage, setSettingsPage] = useState<"general" | "appearance">(
    "general",
  );
  const [snap, S] = useState<Snapshot>({ root: null, spaces: [] }),
    [chosen, C] = useState(""),
    [docs, D] = useState<Doc[]>([]),
    [entries, E] = useState<Entry[]>([]),
    [tab, T] = useState(tabs[0]),
    [q, Q] = useState(""),
    [searchResults, H] = useState<{ key: string; rows: Hit[] } | null>(null),
    [err, F] = useState(""),
    [msg, M] = useState(""),
    [dialog, G] = useState(""),
    [value, V] = useState(""),
    [edit, A] = useState<Entry | null>(null),
    [view, P] = useState<Doc | null>(null),
    [arch, R] = useState(false),
    [side, B] = useState(true),
    [working, W] = useState<{ id: string; stage: "processing" | "ocr" } | null>(
      null,
    );
  const [overview, O] = useState(false),
    [anchor, U] = useState("");
  const space = snap.spaces.find((x) => x.id === chosen),
    live = useRef(chosen);
  live.current = chosen;
  const [contextDraft, setContextDraft] = useState<{
    project: string;
    instructions: string;
    memory: string;
  } | null>(null);
  const [contextSaving, setContextSaving] = useState(false);
  const draft = contextDraft?.project === chosen ? contextDraft : null;
  const instructions = draft?.instructions ?? space?.instructions ?? "";
  const memory = draft?.memory ?? space?.memory ?? "";
  const contextDirty =
    !!draft &&
    (instructions !== space?.instructions || memory !== space?.memory);
  async function saveContext() {
    if (!draft || contextSaving) return;
    setContextSaving(true);
    try {
      await call("context", { space: chosen, instructions, memory });
      ++refreshSequence.current;
      S((old) => ({
        ...old,
        spaces: old.spaces.map((s) =>
          s.id === chosen ? { ...s, instructions, memory } : s,
        ),
      }));
      setContextDraft((current) => (current === draft ? null : current));
      if (live.current === chosen) M(tr("ui.contextSaved"));
    } finally {
      setContextSaving(false);
    }
  }
  const [selectingFolder, setSelectingFolder] = useState(false);
  const pickerPending = useRef(false);
  const mainPanel = useRef<HTMLElement>(null);
  const previousNavigation = useRef("");
  React.useLayoutEffect(() => {
    const key = JSON.stringify([
      chosen,
      tab,
      overview,
      view?.id,
      edit?.id,
      !!edit,
    ]);
    if (previousNavigation.current === key) return;
    const initial = !previousNavigation.current;
    previousNavigation.current = key;
    if (initial || view) return;
    const el =
      mainPanel.current?.querySelector(".view-content") ??
      mainPanel.current?.querySelector("section");
    if (!el) return;
    const style = getComputedStyle(el);
    const duration = parseFloat(style.getPropertyValue("--navigation-ms"));
    if (!duration) return;
    const travel = style.getPropertyValue("--travel").trim();
    const animation = el.animate(
      [
        {
          opacity: style.getPropertyValue("--enter-opacity"),
          transform: "translateY(" + travel + ")",
        },
        { opacity: 1, transform: "none" },
      ],
      { duration, easing: style.getPropertyValue("--ease-out").trim() },
    );
    const cancel = () => animation.cancel();
    window.addEventListener("margin-motion-change", cancel);
    return () => {
      cancel();
      window.removeEventListener("margin-motion-change", cancel);
    };
  }, [chosen, tab, overview, view?.id, edit?.id, !!edit]);
  const search = useRef<HTMLInputElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const dialogOpen = Boolean(dialog);
  React.useLayoutEffect(() => {
    if (!dialogOpen || !modal.current) return;
    const element = modal.current;
    element.showModal();
    element
      .querySelector<HTMLInputElement>(".menu input")
      ?.focus({ preventScroll: true });
    return () => {
      element.close();
      returnFocus.current?.focus({ preventScroll: true });
    };
  }, [dialogOpen]);
  const refreshSequence = useRef(0);
  async function refresh() {
    const request = ++refreshSequence.current;
    const next = await call<Snapshot>("state");
    if (request !== refreshSequence.current) return;
    await setLocale(next.language ?? "en-US");
    if (request !== refreshSequence.current) return;
    S(next);
    C((old) =>
      next.spaces.some((x) => x.id === old)
        ? old
        : next.spaces.find((x) => !x.archived)?.id || "",
    );
  }
  async function setPreference(key: string, value: string) {
    await call("preference", { key, value, space: chosen });
    if (key === "language") {
      M("");
      F("");
    }
    await refresh();
  }
  const contentsSequence = useRef(0);
  async function contents(id: string) {
    if (!id || id !== live.current) return;
    const request = ++contentsSequence.current;
    const data = await call<{ docs: Doc[]; entries: Entry[] }>("list", {
      space: id,
    });
    if (request === contentsSequence.current && live.current === id) {
      D(data.docs);
      E(data.entries);
    }
  }
  async function run(fn: () => Promise<unknown>) {
    try {
      F("");
      await fn();
    } catch (e) {
      if (String(e) === "error.chooseWorkspace") {
        G("");
        await refresh();
      }
      F(message(e));
    }
  }
  useEffect(() => {
    void run(refresh);
    const key = (e: KeyboardEvent) => {
      if (
        e.ctrlKey &&
        e.key.toLowerCase() === "k" &&
        !e.repeat &&
        !modal.current
      ) {
        e.preventDefault();
        open("Căutare și comenzi");
      }
      if (e.key === "Escape" && !modal.current && !e.defaultPrevented) P(null);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    D([]);
    E([]);
    H(null);
    P(null);
    A(null);
    Q("");
    void run(() => contents(chosen));
  }, [chosen]);
  useEffect(() => {
    setContextDraft(null);
  }, [chosen]);
  useEffect(() => {
    if (!snap.root) return;
    let off = false;
    let timer: ReturnType<typeof setTimeout>;
    let lastScan = 0;
    async function tick() {
      let busy = false;
      let scanned = false;
      try {
        if (
          Date.now() - lastScan > 60000 ||
          (await changed().catch(() => true))
        ) {
          await call("scan");
          scanned = true;
          lastScan = Date.now();
          await refresh();
        }
        if (!off) {
          busy = await indexNext((id, stage) => {
            if (!off) W({ id, stage });
          });
          if (!off && (busy || scanned)) await contents(live.current);
        }
      } catch (e) {
        if (!off) {
          await refresh();
          if (!off) F(message(e));
        }
      } finally {
        if (!off) {
          W(null);
          timer = setTimeout(tick, busy ? 100 : 3500);
        }
      }
    }
    void tick();
    return () => {
      off = true;
      clearTimeout(timer);
    };
  }, [snap.root]);
  const [folder, setFolder] = useState("");
  const [wholeProject, setWholeProject] = useState(false);
  useEffect(() => {
    setFolder("");
    setWholeProject(false);
  }, [chosen]);
  const query = q.trim();
  const searchFolder = wholeProject ? "" : folder;
  const searchKey = JSON.stringify([chosen, searchFolder, query]);
  const hits = searchResults?.key === searchKey ? searchResults.rows : [];
  const searching = Boolean(query && searchResults?.key !== searchKey);
  useEffect(() => {
    let stale = false;
    if (!query || !chosen) {
      H(null);
      return;
    }
    const timer = setTimeout(() => {
      call<Hit[]>("search", { space: chosen, folder: searchFolder, query })
        .then((r) => {
          if (!stale) H({ key: searchKey, rows: r });
        })
        .catch((e) => {
          if (!stale) {
            H({ key: searchKey, rows: [] });
            F(message(e));
          }
        });
    }, 150);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query, chosen, docs, searchFolder, searchKey]);
  function open(d: string, v = "") {
    if (!modal.current)
      returnFocus.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    if (d === "Setări") setSettingsPage("general");
    G(d);
    F("");
    V(v);
    M("");
  }
  async function action(op: string, args: Record<string, unknown> = {}) {
    await call(op, { space: chosen, ...args });
    await refresh();
    await contents(chosen);
    G("");
  }
  async function chooseWorkspace(create: boolean) {
    if (pickerPending.current) return;
    pickerPending.current = true;
    setSelectingFolder(true);
    try {
      if (
        !(await call<boolean>(
          create ? "newWorkspace" : "choose",
          create ? { name: value.trim() } : {},
        ))
      ) {
        G("");
        return;
      }
      C("");
      A(null);
      P(null);
      O(false);
      R(false);
      T(tabs[0]);
      G("");
      M("");
      F("");
      await refresh();
    } finally {
      pickerPending.current = false;
      setSelectingFolder(false);
    }
  }
  async function submit() {
    if (dialog === "newWorkspace") {
      await chooseWorkspace(true);
      return;
    }
    if (dialog === "Spațiu nou") {
      const project = await call<string>("create", {
        name: value.trim(),
        kind: "proiect",
      });
      await refresh();
      A(null);
      P(null);
      O(false);
      R(false);
      T(tabs[0]);
      C(project);
      G("");
      return;
    }
    if (dialog === "Redenumește") await action("rename", { name: value });
    if (dialog === "Dosar nou") await action("folder", { name: value });
    if (dialog === "Elimină spațiul") {
      await call("delete", { space: chosen, confirm: true });
      C("");
      G("");
      await refresh();
    }
    if (dialog === "Șterge înregistrarea") {
      await action("removeEntry", { id: edit?.id, confirm: true });
      A(null);
    }
  }
  const savedEntry = entries.find((e) => e.id === edit?.id);
  const draftDirty = Boolean(
    edit &&
    (edit.title !== (savedEntry?.title ?? "") ||
      edit.body !== (savedEntry?.body ?? (tab === "Programă" ? steps[0] : ""))),
  );
  const pendingNavigation = useRef<(() => void) | null>(null);
  function navigate(fn: () => void) {
    if (draftDirty || contextDirty) {
      pendingNavigation.current = fn;
      open("Modificări nesalvate");
      return;
    }
    fn();
  }
  const visibleDocs = folder
    ? docs.filter((d) => d.relativePath.startsWith(folder + "\\"))
    : docs;
  const shownDocs = [...visibleDocs].sort((a, b) =>
    a.path.localeCompare(b.path, locale(), { numeric: true }),
  );
  const filtered = entries.filter((e) => e.kind === tab);
  const shown = snap.spaces.filter((s) => Boolean(s.archived) === arch);
  return (
    <div className={"app " + (side ? "" : "compact")}>
      <aside id="workspace-sidebar" inert={!side}>
        <div className="brand">
          <img src="/margin-book.png" width="26" height="26" alt="" />
          <b>Margin</b>
        </div>
        {snap.root && (
          <button
            aria-current={overview ? "page" : undefined}
            className="overview"
            onClick={() =>
              navigate(() => {
                A(null);
                O(true);
              })
            }
          >
            {tr("ui.overview")}{" "}
          </button>
        )}
        {snap.root && (
          <div className="sidehead">
            <span>{tr("ui.workspaces")}</span>
            <button
              aria-label={tr("ui.newProject")}
              disabled={!snap.root}
              onClick={() => navigate(() => open("Spațiu nou"))}
            >
              <Plus size={16} />
            </button>
          </div>
        )}
        <nav>
          {shown.map((s) => (
            <button
              key={s.id}
              aria-current={!overview && chosen === s.id ? "page" : undefined}
              onClick={() =>
                navigate(() => {
                  O(false);
                  C(s.id);
                })
              }
            >
              <Layers3 size={16} />
              {s.name}
            </button>
          ))}
        </nav>
        <div className="bottom">
          <button onClick={() => open("Setări")}>
            <SlidersHorizontal size={16} />
            {tr("ui.settings")}
          </button>
          {snap.root && (
            <button onClick={() => open("Profil academic")}>
              <SlidersHorizontal size={16} />
              {tr("ui.academicProfile")}{" "}
            </button>
          )}
          {snap.root && (
            <button onClick={() => open("Copii de siguranță")}>
              <Layers3 size={16} />
              {tr("ui.backups")}{" "}
            </button>
          )}
          {snap.root && (
            <button onClick={() => R(!arch)}>
              <Archive size={16} />
              {arch ? tr("ui.activeWorkspaces") : tr("ui.archive")}
            </button>
          )}
          {snap.root && (
            <>
              <button onClick={() => navigate(() => open("newWorkspace"))}>
                <Plus size={16} />
                {tr("ui.newWorkspace")}
              </button>
              <button
                disabled={selectingFolder}
                onClick={() =>
                  navigate(() => void run(() => chooseWorkspace(false)))
                }
              >
                <FolderOpen size={16} />
                {tr("ui.openWorkspace")}
              </button>
            </>
          )}
        </div>
      </aside>
      <main ref={mainPanel}>
        <header>
          <button
            aria-controls="workspace-sidebar"
            aria-expanded={side}
            aria-label={tr("ui.toggleSidebar")}
            data-tip={tr("ui.toggleSidebar")}
            onClick={() => B(!side)}
          >
            <PanelLeft size={17} />
          </button>
          <span title={snap.root ?? undefined}>
            {snap.root ? filename(snap.root) || snap.root : "Margin"}
          </span>
          <ChevronRight size={14} />
          <strong>
            {overview ? tr("ui.overview") : space?.name || tr("ui.workspaces")}
          </strong>
          <button
            className="command"
            aria-label={tr("ui.searchAndCommands")}
            onClick={() => open("Căutare și comenzi")}
          >
            <Search size={16} />
            <kbd>Ctrl K</kbd>
          </button>
        </header>
        {err && !dialog && (
          <div role="alert" className="notice">
            {err}
            <button aria-label={tr("ui.dismissError")} onClick={() => F("")}>
              <X size={15} />
            </button>
          </div>
        )}
        {msg && (
          <div role="status" className="notice">
            {msg}
            <button onClick={() => M("")}>{tr("ui.close")}</button>
          </div>
        )}
        {!snap.root ? (
          <section className="welcome">
            <LibraryBig size={36} />
            <h1>{tr("ui.yourAcademicLibrary")}</h1>
            <p>
              {tr(
                snap.missingRoot
                  ? "ui.workspaceUnavailable"
                  : "ui.chooseTheFolderWhereYouKeepYour",
              )}
            </p>
            <button className="primary" onClick={() => open("newWorkspace")}>
              <FolderOpen size={16} />
              {tr("ui.newWorkspace")}
            </button>
            <button
              disabled={selectingFolder}
              onClick={() => run(() => chooseWorkspace(false))}
            >
              {tr("ui.openWorkspace")}
            </button>
          </section>
        ) : overview ? (
          <section>
            <Dashboard
              spaces={snap.spaces}
              go={(id) => {
                C(id);
                O(false);
                T(tabs[0]);
              }}
            />
          </section>
        ) : !space ? (
          <section>
            <h1>{filename(snap.root) || snap.root}</h1>
            <button onClick={() => open("Spațiu nou")}>
              {tr("ui.newProject")}{" "}
            </button>
          </section>
        ) : (
          <section>
            <div className="title">
              <div>
                <small>
                  {space.kind === "proiect"
                    ? tr("ui.project")
                    : tr("ui.workspace")}
                  {space.archived ? " " + tr("ui.archived") : ""}
                </small>
                <h1>{space.name}</h1>
              </div>
              <button
                aria-label={tr("ui.manageWorkspace")}
                data-tip={tr("ui.manageWorkspace")}
                onClick={() => open("Gestionează spațiul")}
              >
                <MoreHorizontal />
              </button>
            </div>
            <ProjectTabs
              active={tab}
              select={(t) =>
                navigate(() => {
                  T(t);
                  P(null);
                  A(null);
                })
              }
            />
            <div className="view-content">
              {tab === tabs[0] ? (
                view ? (
                  <Reader
                    key={view.id}
                    doc={view}
                    anchor={anchor}
                    back={() => P(null)}
                    retry={() =>
                      run(async () => {
                        await action("retry", { doc: view.id });
                        P(null);
                      })
                    }
                  />
                ) : (
                  <>
                    <div className="toolbar">
                      <label className="search">
                        <Search size={16} />
                        <input
                          ref={search}
                          value={q}
                          placeholder={tr("ui.searchDocuments")}
                          onChange={(e) => {
                            Q(e.target.value);
                            if (!e.target.value.trim()) setWholeProject(false);
                          }}
                        />
                      </label>
                      <button onClick={() => run(() => action("explore"))}>
                        <FolderOpen size={16} />
                        {tr("ui.openFolder")}{" "}
                      </button>
                    </div>
                    <div className="subhead">
                      <button onClick={() => open("Dosare")}>
                        {(query ? searchFolder : folder) || tr("ui.allFolders")}{" "}
                        ▾
                      </button>
                      {query && folder && (
                        <button onClick={() => setWholeProject(!wholeProject)}>
                          {wholeProject
                            ? tr("ui.searchInFolder", { folder })
                            : tr("ui.searchEntireProject")}
                        </button>
                      )}
                      <span>
                        {searching ? (
                          tr("ui.searching")
                        ) : (
                          <>
                            {query ? tr("ui.results") : tr("ui.documents")} ·{" "}
                            {num(query ? hits.length : shownDocs.length)}
                          </>
                        )}
                      </span>
                    </div>
                    {query
                      ? hits.map((h, i) => (
                          <button
                            className="row"
                            key={i}
                            onClick={() => {
                              U(h.anchor);
                              P(docs.find((d) => d.id === h.doc) || null);
                            }}
                          >
                            <FileText />
                            <span>
                              <b>
                                {filename(
                                  docs.find((d) => d.id === h.doc)?.path || "",
                                )}{" "}
                                · {anchorLabel(h.anchor)}
                              </b>
                              <small>{h.text}</small>
                            </span>
                          </button>
                        ))
                      : shownDocs.map((d) => (
                          <button
                            className="row"
                            key={d.id}
                            onClick={() => {
                              U("");
                              P(d);
                            }}
                          >
                            <FileText />
                            <span>
                              <b>{filename(d.path)}</b>
                              <small>
                                {d.path.split(/[\\/]/).slice(-2, -1)}
                              </small>
                            </span>
                            <small
                              data-state={
                                working?.id === d.id ? "processing" : d.state
                              }
                            >
                              {working?.id === d.id
                                ? tr("appearance." + working.stage)
                                : (
                                    {
                                      ready: tr("ui.indexed"),
                                      error: tr("ui.needsReview"),
                                      pending: tr("ui.pending"),
                                    } as Record<string, string>
                                  )[d.state]}
                            </small>
                          </button>
                        ))}
                    {((!query && !shownDocs.length) ||
                      (query && !searching && !hits.length)) && (
                      <div className="empty">
                        <LibraryBig />
                        <h2>
                          {query
                            ? tr("ui.noResults")
                            : tr("ui.yourFolderIsReady")}
                        </h2>
                        <p>
                          {query
                            ? tr("ui.tryAnotherWordOrCheckTheIndexing")
                            : tr("ui.addDocumentsInFileExplorerTheyWill")}
                        </p>
                      </div>
                    )}
                  </>
                )
              ) : tab === "Context" ? (
                <>
                  <h2>
                    <SlidersHorizontal size={18} />
                    {tr("ui.academicContext")}{" "}
                  </h2>
                  <label>
                    {tr("ui.workspaceInstructions")}{" "}
                    <textarea
                      value={instructions}
                      onChange={(e) =>
                        setContextDraft({
                          project: chosen,
                          instructions: e.target.value,
                          memory,
                        })
                      }
                    />
                  </label>
                  <label>
                    {tr("ui.persistentMemory")}{" "}
                    <textarea
                      value={memory}
                      onChange={(e) =>
                        setContextDraft({
                          project: chosen,
                          instructions,
                          memory: e.target.value,
                        })
                      }
                    />
                  </label>
                  <button
                    className="primary"
                    disabled={!contextDirty || contextSaving}
                    onClick={() => run(saveContext)}
                  >
                    {tr("ui.saveContext")}{" "}
                  </button>
                  <button
                    onClick={() =>
                      run(async () => {
                        const profile = await call("profile");
                        const payload = JSON.stringify(
                          {
                            space: space.name,
                            instructions,
                            memory,
                            profile,
                            responseLanguage: snap.aiLanguage ?? "auto",
                            conversations: entries.filter(
                              (e) => e.kind === "Conversații",
                            ),
                          },
                          null,
                          2,
                        );
                        M(
                          tr("ui.exportedTo") +
                            " " +
                            (await call("export", {
                              space: chosen,
                              name: "Context-" + Date.now() + ".json",
                              bytes: Array.from(
                                new TextEncoder().encode(payload),
                              ),
                            })),
                        );
                      })
                    }
                  >
                    {tr("ui.exportMemory")}{" "}
                  </button>
                </>
              ) : edit ? (
                <>
                  <div className="toolbar">
                    <button onClick={() => navigate(() => A(null))}>
                      <ArrowLeft size={16} />
                      {tr("ui.back")}{" "}
                    </button>
                    <button
                      className="primary"
                      onClick={() =>
                        run(async () => {
                          if (!edit.title.trim())
                            throw Error(tr("ui.enterATitle"));
                          const id = await call<string>("save", {
                            space: chosen,
                            ...edit,
                          });
                          A({ ...edit, id });
                          await contents(chosen);
                          M(tr("ui.savedLocally"));
                        })
                      }
                    >
                      {tr("ui.save")}{" "}
                    </button>
                  </div>
                  <label>
                    {tr("ui.title")}{" "}
                    <input
                      value={edit.title}
                      onChange={(e) => A({ ...edit, title: e.target.value })}
                    />
                  </label>
                  {tab === "Programă" ? (
                    <label>
                      {tr("ui.status")}{" "}
                      <select
                        value={edit.body}
                        onChange={(e) => A({ ...edit, body: e.target.value })}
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
                        onChange={(e) => A({ ...edit, body: e.target.value })}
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
                          tab === "Conversații"
                            ? "ui.conversationContext"
                            : "ui.content",
                        )}
                        value={edit.body}
                        onChange={(e) => A({ ...edit, body: e.target.value })}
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
                      (space.format === "pdf"
                        ? ["pdf", "docx"]
                        : ["docx", "pdf"]
                      ).map((fmt) => (
                        <button
                          key={fmt}
                          onClick={() =>
                            run(async () =>
                              M(
                                tr("ui.exportedTo") +
                                  " " +
                                  (await exportEntry(chosen, edit, fmt)),
                              ),
                            )
                          }
                        >
                          {tr("ui.export")} {fmt.toUpperCase()}
                        </button>
                      ))}
                    {edit.id && (
                      <Evidence
                        space={chosen}
                        id={edit.id}
                        docs={docs}
                        open={(d, a) => {
                          T(tabs[0]);
                          U(a);
                          P(d);
                        }}
                      />
                    )}
                    {edit.id && (
                      <>
                        <button
                          onClick={() =>
                            run(async () => {
                              const versions = await call<
                                { saved: string; body: string; title: string }[]
                              >("versions", { space: chosen, id: edit.id });
                              open(
                                "Istoric",
                                versions
                                  .map(
                                    (x) =>
                                      displayDate(
                                        x.saved.replace(" ", "T") + "Z",
                                      ) +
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
              ) : (
                <>
                  <div className="toolbar">
                    <h2>
                      {tab === "Planificare" ? (
                        <CalendarDays />
                      ) : (
                        <NotebookPen />
                      )}
                      {label(tab)}
                    </h2>
                    <button
                      onClick={() =>
                        A({
                          title: "",
                          body: tab === "Programă" ? steps[0] : "",
                          kind: tab,
                        })
                      }
                    >
                      <Plus size={16} />
                      {tr("ui.add")}{" "}
                    </button>
                  </div>
                  {tab === "Programă" && (
                    <CurriculumImport
                      space={chosen}
                      docs={docs}
                      done={() => {
                        void contents(chosen);
                        M(tr("ui.requirementsImported"));
                      }}
                    />
                  )}
                  {tab === "Conversații" && (
                    <p>{tr("ui.aiIsDisconnectedYouCanSaveConversations")} </p>
                  )}
                  {filtered.map((e) => (
                    <button
                      className="row"
                      key={e.id}
                      onClick={() => A({ ...e })}
                    >
                      <FileText />
                      <span>
                        <b>{e.title}</b>
                        <small>
                          {tab === "Programă"
                            ? label(e.body)
                            : tab === "Planificare"
                              ? displayDate(e.body)
                              : e.body.slice(0, 100)}
                        </small>
                      </span>
                    </button>
                  ))}
                  {!filtered.length && (
                    <p className="empty">{tr("ui.noEntriesInThisWorkspace")}</p>
                  )}
                </>
              )}
            </div>
          </section>
        )}
        <footer>
          <span className="dot" />
          {tr("ui.localLibrary")}
          <span className="push" />
          {working && tr("appearance." + working.stage)}
        </footer>
      </main>
      {dialog && (
        <dialog
          ref={modal}
          className={
            dialog === "Setări"
              ? "settings-dialog"
              : dialog === "Căutare și comenzi"
                ? "command-dialog"
                : undefined
          }
          aria-labelledby="modal-heading"
          onCancel={(event) => {
            event.preventDefault();
            G("");
          }}
        >
          <div className="title">
            <h2 id="modal-heading">
              {dialog === "newWorkspace"
                ? tr("ui.newWorkspace")
                : label(dialog)}
            </h2>
            <button aria-label={tr("ui.close")} onClick={() => G("")}>
              <X size={18} />
            </button>
          </div>
          {dialog === "Modificări nesalvate" ? (
            <>
              <p>
                {tr(
                  contextDirty
                    ? "ui.discardContext"
                    : "ui.discardChangesToTheOpenEntry",
                )}
              </p>
              <div className="actions">
                <button autoFocus onClick={() => G("")}>
                  {tr("ui.keepEditing")}{" "}
                </button>
                <button
                  onClick={() => {
                    G("");
                    setContextDraft(null);
                    pendingNavigation.current?.();
                    pendingNavigation.current = null;
                  }}
                >
                  {tr("ui.discardChanges")}{" "}
                </button>
              </div>
            </>
          ) : dialog === "Căutare și comenzi" ? (
            <CommandPalette
              commands={[
                ...tabs,
                "Privire de ansamblu",
                "Profil academic",
                "Copii de siguranță",
              ]}
              projects={snap.spaces}
              projectName={space?.name}
              onSearch={(query) =>
                navigate(() => {
                  G("");
                  O(false);
                  T(tabs[0]);
                  setWholeProject(true);
                  Q(query);
                  P(null);
                  A(null);
                })
              }
              onCommand={(t) => {
                if (t === "Profil academic" || t === "Copii de siguranță") {
                  open(t);
                  return;
                }
                navigate(() => {
                  G("");
                  O(t === "Privire de ansamblu");
                  T(tabs.includes(t) ? t : tabs[0]);
                  A(null);
                  P(null);
                });
              }}
              onProject={(id) =>
                navigate(() => {
                  G("");
                  O(false);
                  C(id);
                  A(null);
                  T(tabs[0]);
                })
              }
            />
          ) : dialog === "Setări" ? (
            <div>
              <div
                className="settings-nav"
                role="group"
                aria-label={tr("ui.settings")}
              >
                {(["general", "appearance"] as const).map((key) => (
                  <button
                    key={key}
                    aria-pressed={settingsPage === key}
                    onClick={() => setSettingsPage(key)}
                  >
                    {tr(
                      key === "general"
                        ? "settings.general"
                        : "appearance.title",
                    )}
                  </button>
                ))}
              </div>
              {settingsPage === "appearance" ? (
                <AppearanceSettings />
              ) : (
                <>
                  <label>
                    {tr("settings.language")}
                    <select
                      aria-label={tr("settings.language")}
                      value={snap.language ?? "en-US"}
                      onChange={(e) =>
                        run(() => setPreference("language", e.target.value))
                      }
                    >
                      <option value="en-US">English</option>
                      <option value="ro-RO">Română</option>
                    </select>
                  </label>
                  <label>
                    {tr("settings.aiLanguage")}
                    <select
                      aria-label={tr("settings.aiLanguage")}
                      value={snap.aiLanguage ?? "auto"}
                      onChange={(e) =>
                        run(() => setPreference("aiLanguage", e.target.value))
                      }
                    >
                      <option value="auto">{tr("settings.automatic")}</option>
                      <option value="en-US">English</option>
                      <option value="ro-RO">Română</option>
                    </select>
                  </label>
                </>
              )}
            </div>
          ) : dialog === "Profil academic" ? (
            <Profile />
          ) : dialog === "Mută spațiul" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => action("moveSpace", { destination: value }));
              }}
            >
              <label>
                {tr("ui.destination")}{" "}
                <select value={value} onChange={(e) => V(e.target.value)}>
                  <option value="">{tr("ui.libraryFolder")}</option>
                  {snap.spaces
                    .filter((s) => s.id !== chosen && !s.archived)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </label>
              <p>{tr("ui.theWorkspaceFolderAndItsDocumentsWill")} </p>
              <button className="primary">{tr("ui.confirmMove")}</button>
            </form>
          ) : dialog === "Dosare" ? (
            <Folders
              space={chosen}
              initialPath={query ? searchFolder : folder}
              onFilter={(p) => {
                setFolder(p);
                setWholeProject(false);
                G("");
              }}
            />
          ) : dialog === "Copii de siguranță" ? (
            <Backups
              restored={() => {
                G("");
                void run(async () => {
                  await refresh();
                  await contents(chosen);
                  M(tr("ui.backupRestored"));
                });
              }}
            />
          ) : dialog === "Gestionează spațiul" ? (
            <div className="menu">
              <label>
                {tr("settings.exportFormat")}
                <select
                  aria-label={tr("settings.exportFormat")}
                  value={space?.format ?? "docx"}
                  onChange={(e) =>
                    run(() => setPreference("format", e.target.value))
                  }
                >
                  <option value="docx">DOCX</option>
                  <option value="pdf">PDF</option>
                </select>
              </label>
              <button onClick={() => open("Mută spațiul")}>
                {tr("ui.moveToAnotherWorkspace")}{" "}
              </button>
              {[
                "Redenumește",
                "Dosar nou",
                "Mută mai sus",
                "Mută mai jos",
                space?.archived ? "Reactivează" : "Arhivează",
                "Elimină spațiul",
              ].map((l, i) => (
                <button
                  key={l}
                  onClick={() =>
                    [2, 3, 4].includes(i)
                      ? run(() =>
                          action(
                            i === 2
                              ? "up"
                              : i === 3
                                ? "down"
                                : space?.archived
                                  ? "restore"
                                  : "archive",
                          ),
                        )
                      : open(l, i === 0 ? space?.name : "")
                  }
                >
                  {label(l)}
                </button>
              ))}
            </div>
          ) : dialog === "Istoric" ? (
            <pre>{value}</pre>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(submit);
              }}
            >
              {dialog === "Elimină spațiul" ? (
                <p>{tr("workspace.confirmRemove", { name: space?.name })}</p>
              ) : dialog === "Șterge înregistrarea" ? (
                <p>{tr("ui.deleteThisEntryAndItsSavedRevisions")}</p>
              ) : (
                <>
                  <label>
                    {tr("ui.name")}{" "}
                    <input
                      autoFocus
                      required
                      value={value}
                      onChange={(e) => V(e.target.value)}
                    />
                  </label>
                </>
              )}
              <div className="actions">
                <button type="button" onClick={() => G("")}>
                  {tr("ui.cancel")}{" "}
                </button>
                <button
                  className={
                    ["Elimină spațiul", "Șterge înregistrarea"].includes(dialog)
                      ? "danger"
                      : "primary"
                  }
                  disabled={selectingFolder}
                >
                  {tr(
                    dialog === "newWorkspace"
                      ? "ui.chooseLocation"
                      : "ui.confirm",
                  )}
                </button>
              </div>
            </form>
          )}
          {err && <p role="alert">{err}</p>}
        </dialog>
      )}
    </div>
  );
}
function Reader({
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
void initializeAppearance().then(() =>
  createRoot(document.getElementById("root")!).render(<App />),
);
