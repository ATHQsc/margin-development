import { useState, useEffect, useMemo } from "react";
import { call, type Doc, type Hit } from "./api";
import { locale, message } from "./i18n";
export function useLibrarySearch(
  chosen: string,
  docs: Doc[],
  q: string,
  report: (error: string) => void,
) {
  const [searchResults, setResults] = useState<{
    key: string;
    rows: Hit[];
  } | null>(null);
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
      setResults(null);
      return;
    }
    const timer = setTimeout(() => {
      call<Hit[]>("search", { space: chosen, folder: searchFolder, query })
        .then((r) => {
          if (!stale) setResults({ key: searchKey, rows: r });
        })
        .catch((e) => {
          if (!stale) {
            setResults({ key: searchKey, rows: [] });
            report(message(e));
          }
        });
    }, 150);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query, chosen, docs, searchFolder, searchKey, report]);
  const language = locale();
  const shownDocs = useMemo(() => {
    const compare = new Intl.Collator(language, { numeric: true }).compare;
    const visible = folder
      ? docs.filter((d) => d.relativePath.startsWith(folder + "\\"))
      : [...docs];
    return visible.sort((a, b) => compare(a.path, b.path));
  }, [docs, folder, language]);
  return {
    folder,
    setFolder,
    wholeProject,
    setWholeProject,
    query,
    searchFolder,
    searching,
    hits,
    shownDocs,
  };
}
