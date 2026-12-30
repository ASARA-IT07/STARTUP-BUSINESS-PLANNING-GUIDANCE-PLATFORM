import { describe, expect, it } from "vitest";
import { FileLinks, LINK_SECONDS } from "./file-links.js";

const links = new FileLinks();
const now = Date.parse("2026-12-20T10:00:00Z");
const parts = (url: string) => {
  const query = new URL(url, "http://x").searchParams;
  return [query.get("expires")!, query.get("signature")!] as const;
};

describe("signed file links", () => {
  const [expires, signature] = parts(links.create("file-1", now).url);

  it("works until it expires", () => {
    const last = now + (LINK_SECONDS - 1) * 1000;
    expect(links.isValid("file-1", expires, signature, last)).toBe(true);
    const late = now + LINK_SECONDS * 1000;
    expect(links.isValid("file-1", expires, signature, late)).toBe(false);
  });

  it("refuses another file, a later time or a changed signature", () => {
    const later = String(Number(expires) + 1000);
    expect(links.isValid("file-2", expires, signature, now)).toBe(false);
    expect(links.isValid("file-1", later, signature, now)).toBe(false);
    expect(links.isValid("file-1", expires, `${signature}x`, now)).toBe(false);
    expect(links.isValid("file-1", "abc", signature, now)).toBe(false);
    expect(new FileLinks().isValid("file-1", expires, signature, now)).toBe(
      false,
    );
  });
});
