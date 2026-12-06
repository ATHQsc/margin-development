import registry from "./appearance-registry.json";
import { invoke } from "@tauri-apps/api/core";
import { call } from "./api";

export const { themes, accents } = registry;
export type Theme = keyof typeof themes;
export type Accent = "default" | keyof typeof accents;
export type Motion = "off" | "subtle" | "refined";
export type Appearance = {
  theme: Theme;
  accent: Accent;
  motion: Motion;
  reduce: boolean;
  system: boolean;
  light: Theme;
  dark: Theme;
};
export const defaults = registry.defaults as Appearance;
export function effectiveTheme(p: Appearance, dark: boolean): Theme {
  return p.system ? (dark ? p.dark : p.light) : p.theme;
}
export function normalize(raw: Partial<Appearance> | null): Appearance {
  const p = { ...defaults, ...raw };
  const valid = (t: Theme) => Object.hasOwn(themes, t);
  return {
    theme: valid(p.theme) ? p.theme : defaults.theme,
    accent: Object.hasOwn(accents, p.accent) ? p.accent : "default",
    motion: ["off", "subtle", "refined"].includes(p.motion)
      ? p.motion
      : defaults.motion,
    system: p.system === true,
    reduce: p.reduce === true,
    light:
      valid(p.light) && themes[p.light].scheme === "light"
        ? p.light
        : defaults.light,
    dark:
      valid(p.dark) && themes[p.dark].scheme === "dark"
        ? p.dark
        : defaults.dark,
  };
}
let current = defaults,
  saved = defaults;
let pending = Promise.resolve();
const listeners = new Set<() => void>();
export const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export const getAppearance = () => current;
let systemDark: MediaQueryList, reduceMotion: MediaQueryList;
let nativeTheme = "";
let transitionFrame = 0;
let nativeReady = false;
function nativeSurface(reveal: boolean) {
  const palette = themes[effectiveTheme(current, systemDark.matches)];
  const key = palette.canvas + current.system;
  if (!reveal && key === nativeTheme) return;
  nativeTheme = key;
  const rgb = palette.canvas
    .slice(1)
    .match(/../g)!
    .map((x) => parseInt(x, 16));
  void invoke("appearance_surface", {
    rgb,
    dark: palette.scheme === "dark",
    system: current.system,
    reveal,
  }).catch(console.error);
}
function apply() {
  const root = document.documentElement;
  const theme = effectiveTheme(current, systemDark.matches);
  const palette = themes[theme];
  const isLight = palette.scheme === "light";
  // A light/dark crossfade makes text disappear halfway through the transition.
  if (root.dataset.scheme !== palette.scheme) {
    cancelAnimationFrame(transitionFrame);
    root.dataset.paletteInstant = "true";
    transitionFrame = requestAnimationFrame(() => {
      transitionFrame = requestAnimationFrame(() => {
        delete root.dataset.paletteInstant;
      });
    });
  }
  const accent =
    current.accent === "default"
      ? palette.accent
      : accents[current.accent][Number(isLight)];
  for (const [k, v] of Object.entries(palette)) {
    if (k !== "scheme" && k !== "accent") root.style.setProperty("--" + k, v);
  }
  root.style.setProperty("--accent", accent);
  root.style.colorScheme = palette.scheme;
  root.dataset.scheme = palette.scheme;
  root.dataset.theme = theme;
  const motion =
    reduceMotion.matches || current.reduce ? "off" : current.motion;
  if (root.dataset.motion !== motion) {
    root.dataset.motion = motion;
    window.dispatchEvent(new Event("margin-motion-change"));
  }
  if (nativeReady) nativeSurface(false);
  listeners.forEach((fn) => fn());
}
export async function initializeAppearance() {
  systemDark = matchMedia("(prefers-color-scheme: dark)");
  reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  try {
    current = saved = normalize(await call("appearance"));
  } catch (e) {
    console.error(e);
  }
  apply();
  systemDark.addEventListener("change", apply);
  reduceMotion.addEventListener("change", apply);
}
export function revealWindow() {
  if (!nativeReady) {
    nativeReady = true;
    nativeSurface(true);
  }
}
export function changeAppearance(patch: Partial<Appearance>): Promise<void> {
  const next = normalize({ ...current, ...patch });
  current = next;
  apply();
  // Preserve click order even when SQLite is busy indexing.
  const write = pending.then(() => call("setAppearance", { value: next }));
  pending = write.then(
    () => {
      saved = next;
    },
    () => {
      if (current === next) {
        current = saved;
        apply();
      }
    },
  );
  return write;
}
