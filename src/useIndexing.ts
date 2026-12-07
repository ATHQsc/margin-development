import { useEffect, useRef, useState } from "react";
import { call, changed } from "./api";
import { indexNext } from "./extract";
import { message } from "./i18n";
export function useIndexing(
  root: string | null,
  handlers: {
    refresh: () => Promise<void>;
    reloadDocuments: () => Promise<void>;
    report: (s: string) => void;
  },
) {
  const latest = useRef(handlers);
  latest.current = handlers;
  const [working, W] = useState<{
    id: string;
    stage: "processing" | "ocr";
  } | null>(null);
  useEffect(() => {
    if (!root) return;
    let off = false;
    const controller = new AbortController();
    let lastList = 0;
    let needsList = false;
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
          await latest.current.refresh();
        }
        if (!off) {
          busy = await indexNext((id, stage) => {
            if (!off) W({ id, stage });
          }, controller.signal);
          needsList ||= busy || scanned;
          if (!off && needsList && (!busy || Date.now() - lastList >= 400)) {
            await latest.current.reloadDocuments();
            lastList = Date.now();
            needsList = false;
          }
        }
      } catch (e) {
        if (!off) {
          await latest.current.refresh();
          if (!off) latest.current.report(message(e));
        }
      } finally {
        if (!off) {
          W(null);
          timer = setTimeout(tick, busy ? 16 : 3500);
        }
      }
    }
    void tick();
    return () => {
      off = true;
      controller.abort();
      W(null);
      clearTimeout(timer);
    };
  }, [root]);
  return working;
}
