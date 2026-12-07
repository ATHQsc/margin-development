import React, { useRef } from "react";
import { label } from "./i18n";
export const tabs = [
  "Bibliotecă",
  "Materiale",
  "Context",
  "Programă",
  "Planificare",
  "Conversații",
];
export function ProjectTabs({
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
