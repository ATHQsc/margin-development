import { useSyncExternalStore, useState, type CSSProperties } from "react";
import { Check } from "lucide-react";
import { tr } from "./i18n";
import {
  accents,
  changeAppearance,
  defaults,
  getAppearance,
  subscribe,
  themes,
  type Accent,
  type Appearance,
  type Motion,
  type Theme,
} from "./appearance";

export function AppearanceSettings() {
  const p = useSyncExternalStore(subscribe, getAppearance);
  const [error, setError] = useState(false);
  const active = useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset.theme,
  );
  function update(patch: Partial<Appearance>) {
    setError(false);
    void changeAppearance(patch).catch(() => setError(true));
  }
  const themeIds = Object.keys(themes) as Theme[];
  return (
    <div className="appearance-panel">
      <label className="setting-check">
        <input
          type="checkbox"
          checked={p.system}
          onChange={(e) => update({ system: e.target.checked })}
        />
        {tr("appearance.system")}
      </label>
      {p.system && (
        <div className="setting-pair">
          {(["light", "dark"] as const).map((scheme) => (
            <label key={scheme}>
              {tr("appearance." + scheme)}
              <select
                aria-label={tr("appearance." + scheme)}
                value={p[scheme]}
                onChange={(e) => update({ [scheme]: e.target.value })}
              >
                {themeIds
                  .filter((k) => themes[k].scheme === scheme)
                  .map((k) => (
                    <option key={k} value={k}>
                      {tr("appearance.themes." + k)}
                    </option>
                  ))}
              </select>
            </label>
          ))}
        </div>
      )}
      <fieldset className="theme-choices">
        <legend>{tr("appearance.theme")}</legend>
        <div className="theme-grid">
          {themeIds.map((id) => {
            const t = themes[id];
            return (
              <label
                className="theme-option"
                key={id}
                style={
                  {
                    "--sample-bg": t.canvas,
                    "--sample-side": t.sidebar,
                    "--sample-surface": t.surface,
                    "--sample-line": t.secondary,
                    "--sample-border": t.border,
                    "--sample-ink": t.accent,
                  } as CSSProperties
                }
              >
                <input
                  type="radio"
                  name="theme"
                  value={id}
                  checked={active === id}
                  onChange={() => update({ theme: id, system: false })}
                  onClick={() => {
                    if (p.system && id === active)
                      update({ theme: id, system: false });
                  }}
                />
                <span className="theme-sample" aria-hidden="true">
                  <i />
                  <b />
                  <em />
                  <em />
                </span>
                <span className="theme-name">
                  {tr("appearance.themes." + id)}
                  {active === id && <Check size={13} aria-hidden="true" />}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="setting-pair">
        <label>
          {tr("appearance.accent")}
          <select
            aria-label={tr("appearance.accent")}
            value={p.accent}
            onChange={(e) => update({ accent: e.target.value as Accent })}
          >
            {["default", ...Object.keys(accents)].map((a) => (
              <option key={a} value={a}>
                {tr("appearance.accents." + a)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {tr("appearance.motion")}
          <select
            aria-label={tr("appearance.motion")}
            value={p.motion}
            onChange={(e) => update({ motion: e.target.value as Motion })}
          >
            {["off", "subtle", "refined"].map((m) => (
              <option key={m} value={m}>
                {tr("appearance.modes." + m)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="setting-check">
        <input
          type="checkbox"
          checked={p.reduce}
          onChange={(e) => update({ reduce: e.target.checked })}
        />
        {tr("appearance.reduce")}
      </label>
      <div className="appearance-bottom">
        <small>{tr("appearance.systemMotion")}</small>
        <button onClick={() => update(defaults)}>
          {tr("appearance.reset")}
        </button>
      </div>
      {error && <p role="alert">{tr("appearance.saveError")}</p>}
    </div>
  );
}
