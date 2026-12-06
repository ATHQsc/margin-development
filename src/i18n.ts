import { initReactI18next } from "react-i18next";
import i18next from "i18next";
import en from "./locales/en.json";
import ro from "./locales/ro.json";

void i18next.use(initReactI18next).init({
  resources: { en: { translation: en }, ro: { translation: ro } },
  lng: "en-US",
  fallbackLng: "en",
  initAsync: false,
  interpolation: { escapeValue: false },
});
export const locale = () => i18next.language;
export async function setLocale(language: string) {
  if (locale() !== language) await i18next.changeLanguage(language);
  document.documentElement.lang = language;
}
export function tr(key: string, options: Record<string, unknown> = {}): string {
  return i18next.t(key, options);
}
export const num = (n: number) => new Intl.NumberFormat(locale()).format(n);
export function displayDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(locale(), {
        dateStyle: "medium",
        timeStyle: "short",
      });
}
// Persisted v1 entry kinds, curriculum states, and activity events keep their identifiers.
const labels: Record<string, string> = {
  Bibliotecă: "ui.library",
  Materiale: "ui.materials",
  Context: "ui.context",
  Programă: "ui.curriculum",
  Planificare: "ui.planner",
  Conversații: "ui.conversations",
  "Materiale lipsă": "ui.materialsNeeded",
  "Materiale disponibile": "ui.materialsAvailable",
  "Materiale pregătite": "ui.materialsPrepared",
  "În studiu": "ui.studying",
  Recapitulat: "ui.reviewed",
  Evaluat: "ui.assessed",
  "Căutare și comenzi": "ui.searchAndCommands",
  "Spațiu nou": "ui.newWorkspace",
  Redenumește: "ui.rename",
  "Dosar nou": "ui.newFolder",
  "Elimină spațiul": "ui.removeWorkspace",
  "Șterge înregistrarea": "ui.deleteEntry",
  "Modificări nesalvate": "ui.unsavedChanges",
  Setări: "ui.settings",
  "Profil academic": "ui.academicProfile",
  "Copii de siguranță": "ui.backups",
  "Gestionează spațiul": "ui.manageWorkspace",
  Istoric: "ui.versionHistory",
  Dosare: "ui.folders",
  "Mută spațiul": "ui.moveWorkspace",
  "Mută mai sus": "ui.moveUp",
  "Mută mai jos": "ui.moveDown",
  Arhivează: "ui.archiveWorkspace",
  Reactivează: "ui.restoreWorkspace",
  "Privire de ansamblu": "ui.overview",
  "Fișier detectat": "ui.fileDetected",
  "Locație actualizată": "ui.locationUpdated",
  "Indexare finalizată": "ui.indexingComplete",
  "Indexare întreruptă": "ui.indexingInterrupted",
  "Fișier indisponibil": "ui.fileUnavailable",
  "Reindexare programată": "ui.reindexScheduled",
};
export const label = (id: string) =>
  Object.hasOwn(labels, id) ? tr(labels[id]) : id;

export function message(value: unknown): string {
  const text = String(value).replace(/^Error: /, "");
  if (/^error\.[A-Za-z]+$/.test(text) && i18next.exists(text)) return tr(text);
  // Old processing failures were stored as Romanian strings in v1.
  const legacy = Object.entries(ro.error).find(([, value]) => value === text);
  return legacy ? tr("error." + legacy[0]) : text;
}
export function anchorLabel(value: string) {
  return value === "Imagine" ? tr("ui.image") : value;
}
