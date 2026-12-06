/** Read directory sizes before handing OOXML to the ZIP decoder. */
export function checkDocx(bytes: Uint8Array) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (
    end >= Math.max(0, bytes.length - 65557) &&
    data.getUint32(end, true) !== 0x06054b50
  )
    end--;
  if (end < Math.max(0, bytes.length - 65557)) throw Error("error.docx");
  const count = data.getUint16(end + 10, true);
  let offset = data.getUint32(end + 16, true),
    total = 0;
  if (count > 4096) throw Error("error.components");
  for (let i = 0; i < count; i++) {
    if (offset + 46 > end || data.getUint32(offset, true) !== 0x02014b50)
      throw Error("error.directoryZip");
    total += data.getUint32(offset + 24, true);
    if (total > 96 * 1024 * 1024) throw Error("error.docxSize");
    offset +=
      46 +
      data.getUint16(offset + 28, true) +
      data.getUint16(offset + 30, true) +
      data.getUint16(offset + 32, true);
  }
}
export function splitSections(text: string) {
  return text
    .split(/\n\s*\n/)
    .flatMap((p) => p.match(/[\s\S]{1,4000}/g) || [])
    .filter((p) => p.trim())
    .map((body, i) => ({ anchor: "§ " + (i + 1), body }));
}
