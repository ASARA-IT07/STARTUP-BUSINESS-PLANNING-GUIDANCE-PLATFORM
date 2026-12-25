import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const LINK_SECONDS = 300;

// A link that works for a few minutes without signing in again. It is only
// handed out after the sign-in and ownership checks. The secret is new on each
// start, so a restart also ends every link.
export class FileLinks {
  private readonly secret = randomBytes(32);

  create(fileId: string, now = Date.now()) {
    const expires = Math.floor(now / 1000) + LINK_SECONDS;
    return {
      url: `/api/legal/files/${fileId}?expires=${expires}&signature=${this.sign(fileId, expires)}`,
      expiresAt: new Date(expires * 1000).toISOString(),
    };
  }

  isValid(
    fileId: string,
    expires: string,
    signature: string,
    now = Date.now(),
  ) {
    if (!(Number(expires) * 1000 > now)) return false;
    const expected = Buffer.from(this.sign(fileId, Number(expires)));
    const given = Buffer.from(signature);
    return given.length === expected.length && timingSafeEqual(given, expected);
  }

  private sign(fileId: string, expires: number) {
    return createHmac("sha256", this.secret)
      .update(`${fileId}.${expires}`)
      .digest("base64url");
  }
}
