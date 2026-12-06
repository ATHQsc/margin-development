import { tr } from "./i18n";
import { useMemo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

export default function MathPreview({ body }: { body: string }) {
  const formulas = useMemo(
    () =>
      Array.from(
        body.matchAll(/\$([^$\n]{1,2048})\$/g),
        (match) => match[1],
      ).slice(0, 100),
    [body],
  );
  if (!formulas.length) return null;
  return (
    <details>
      <summary>{tr("ui.previewFormulas")}</summary>
      {formulas.map((formula, i) => (
        <p
          key={i}
          dangerouslySetInnerHTML={{
            __html: katex.renderToString(formula, {
              trust: false,
              throwOnError: false,
              maxExpand: 150,
              maxSize: 20,
            }),
          }}
        />
      ))}
    </details>
  );
}
