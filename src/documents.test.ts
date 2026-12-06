import { expect, test } from "vitest";
import { checkDocx, splitSections } from "./documents";
import { Document, Packer, Paragraph } from "docx";
test("Romanian text preserves evidence anchors and caps section size", () => {
  const result = splitSections("Țările române\n\n" + "ă".repeat(5000));
  expect(result.map((s) => s.anchor)).toEqual(["§ 1", "§ 2", "§ 3"]);
  expect(result[0].body).toBe("Țările române");
  expect(result[1].body).toHaveLength(4000);
});
test("accepts a real DOCX and rejects truncated input", async () => {
  const doc = new Document({
    sections: [{ children: [new Paragraph("București")] }],
  });
  const bytes = await Packer.toBuffer(doc);
  expect(() => checkDocx(bytes)).not.toThrow();
  expect(() => checkDocx(bytes.slice(0, 10))).toThrow();
});
