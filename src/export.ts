import { tr, anchorLabel } from "./i18n";
import { call, type Entry } from "./api";
export async function exportEntry(space: string, e: Entry, format: string) {
  const citations = e.id
    ? await call<{ path: string; anchor: string; stale: boolean }[]>(
        "evidence",
        { space, id: e.id },
      )
    : [];
  const body =
    e.body +
    (citations.length
      ? "\n\n" +
        tr("ui.sourcesHeading") +
        "\n" +
        citations
          .map(
            (c, i) =>
              i +
              1 +
              ". " +
              c.path.split(/[\\/]/).pop() +
              " · " +
              anchorLabel(c.anchor) +
              (c.stale ? " (" + tr("ui.sourceChanged") + ")" : ""),
          )
          .join("\n")
      : "");
  let bytes: Uint8Array;
  if (format === "docx") {
    const { Document, Packer, Paragraph, HeadingLevel } = await import("docx");
    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph({ text: e.title, heading: HeadingLevel.TITLE }),
            ...body.split("\n").map((line) => new Paragraph(line)),
          ],
        },
      ],
    });
    bytes = new Uint8Array(await (await Packer.toBlob(doc)).arrayBuffer());
  } else {
    const { PDFDocument } = await import("pdf-lib");
    const pdf = await PDFDocument.create();
    pdf.registerFontkit((await import("@pdf-lib/fontkit")).default);
    const font = await pdf.embedFont(
      await (await fetch("/runtime/regular.ttf")).arrayBuffer(),
      { subset: true },
    );
    let page = pdf.addPage([595, 842]),
      y = 790;
    function line(text: string, size: number) {
      if (y < 52) {
        page = pdf.addPage([595, 842]);
        y = 790;
      }
      page.drawText(text, { x: 48, y, font, size });
      y -= size * 1.6;
    }
    for (const [paragraph, size] of [
      [e.title, 19],
      ...body.split("\n").map((p) => [p, 11]),
    ] as [string, number][]) {
      let buf = "";
      for (const word of paragraph.split(/\s+/)) {
        const next = buf ? buf + " " + word : word;
        if (font.widthOfTextAtSize(next, size) > 495 && buf) {
          line(buf, size);
          buf = word;
        } else buf = next;
      }
      line(buf, size);
    }
    bytes = await pdf.save();
  }
  return call<string>("export", {
    space,
    name: e.title.replace(/[<>:"/\\|?*]/g, "-") + "." + format,
    bytes: Array.from(bytes),
  });
}
