import { useId, useLayoutEffect, useRef, useState } from "react";
import type { Space } from "./api";
import { label, locale, tr } from "./i18n";

type Props = {
  commands: readonly string[];
  projects: Space[];
  projectName?: string;
  onSearch: (query: string) => void;
  onCommand: (id: string) => void;
  onProject: (id: string) => void;
};

export function CommandPalette({
  commands,
  projects,
  projectName,
  onSearch,
  onCommand,
  onProject,
}: Props) {
  const [query, setQuery] = useState("");
  const [selection, select] = useState<string | null>(null);
  const listId = useId();
  const list = useRef<HTMLDivElement>(null);
  const term = query.trim().toLocaleLowerCase(locale());
  const matches = (name: string) =>
    name.toLocaleLowerCase(locale()).includes(term);
  const options = [
    ...(term && projectName
      ? [
          {
            key: "search",
            name: tr("workspace.searchIn", {
              query: query.trim(),
              name: projectName,
            }),
            run: () => onSearch(query.trim()),
          },
        ]
      : []),
    ...commands
      .filter((id) => matches(label(id)))
      .map((id) => ({
        key: "command-" + id,
        name: label(id),
        run: () => onCommand(id),
      })),
    ...projects
      .filter((p) => !p.archived && matches(p.name))
      .map((p) => ({
        key: "project-" + p.id,
        name: p.name,
        run: () => onProject(p.id),
      })),
  ];
  const index = Math.max(
    0,
    options.findIndex((item) => item.key === selection),
  );
  const current = options[index];
  useLayoutEffect(() => {
    const el = list.current;
    const active = el?.querySelector('[aria-selected="true"]');
    if (!el || !active) return;
    const item = active.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    if (item.top < box.top) el.scrollTop += item.top - box.top;
    else if (item.bottom > box.bottom) el.scrollTop += item.bottom - box.bottom;
  }, [index, current?.key, query]);
  return (
    <div className="menu">
      <label id={listId + "-label"}>
        {tr("ui.findACommandOrWorkspace")}
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={current ? listId + "-" + index : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            select(null);
          }}
          onKeyDown={(e) => {
            if (
              !current ||
              e.nativeEvent.isComposing ||
              e.ctrlKey ||
              e.altKey ||
              e.metaKey ||
              e.shiftKey
            )
              return;
            if (e.key === "Enter") {
              e.preventDefault();
              if (!e.repeat) current.run();
            } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const next = index + (e.key === "ArrowDown" ? 1 : -1);
              select(options[(next + options.length) % options.length].key);
            }
          }}
        />
      </label>
      <div
        role="listbox"
        id={listId}
        ref={list}
        aria-labelledby={listId + "-label"}
      >
        {options.map((item, i) => (
          <button
            key={item.key}
            id={listId + "-" + i}
            type="button"
            role="option"
            aria-selected={i === index}
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={item.run}
          >
            {item.name}
          </button>
        ))}
      </div>
      {!current && <p role="status">{tr("ui.noResults")}</p>}
    </div>
  );
}
