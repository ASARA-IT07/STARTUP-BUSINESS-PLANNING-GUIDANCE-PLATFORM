import { describe, expect, it } from "vitest";
import { checkFile, MAX_BYTES, safeName, type FileType } from "./file-check.js";

const all: FileType[] = ["pdf", "jpg", "png", "docx"];
const file = (originalname: string, buffer: Buffer) => ({
  originalname,
  buffer,
  size: buffer.length,
});
const pdf = Buffer.from("%PDF-1.7 demo");
const png = Buffer.from("89504e470d0a1a0a00", "hex");
const jpg = Buffer.from("ffd8ffe000", "hex");
const docx = Buffer.concat([
  Buffer.from("504b0304", "hex"),
  Buffer.from("[Content_Types].xml word/document.xml"),
]);

describe("file check", () => {
  it("accepts the four types by their contents", () => {
    for (const [name, data] of [
      ["a.pdf", pdf],
      ["a.PNG", png],
      ["a.jpeg", jpg],
      ["a.docx", docx],
    ] as const)
      expect(checkFile(file(name, data), all)).toHaveProperty("type");
  });

  it("refuses a file that only has the right name", () => {
    for (const name of ["a.pdf", "a.png", "a.jpg", "a.docx"])
      expect(
        checkFile(file(name, Buffer.from("MZ program")), all),
      ).toHaveProperty("error");
  });

  it("refuses other types, empty, large and missing files", () => {
    for (const bad of [
      file("a.exe", pdf),
      file("pdf", pdf),
      file("a.pdf", Buffer.alloc(0)),
      { originalname: "a.pdf", buffer: pdf, size: MAX_BYTES + 1 },
      undefined,
    ])
      expect(checkFile(bad, all)).toHaveProperty("error");
    expect(checkFile(file("a.png", png), ["pdf"])).toHaveProperty("error");
  });

  it("takes plain text only where asked, and never binary", () => {
    const text = Buffer.from("Demo form: ______ නම");
    expect(checkFile(file("a.txt", text), ["txt"])).toHaveProperty("type");
    expect(checkFile(file("a.txt", text), all)).toHaveProperty("error");
    for (const binary of [png, Buffer.from([0x41, 0, 0x42])])
      expect(checkFile(file("a.txt", binary), ["txt"])).toHaveProperty("error");
  });

  it("keeps only a harmless name", () => {
    expect(safeName('..\\..\\etc/pass"wd\n.pdf')).toBe("passwd.pdf");
    expect(safeName("")).toBe("file");
  });
});
