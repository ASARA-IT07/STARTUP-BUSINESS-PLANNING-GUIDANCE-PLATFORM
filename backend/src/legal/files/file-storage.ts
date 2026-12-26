import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

// Where file contents live. Cloud storage can replace LocalStorage (D11).
export abstract class FileStorage {
  // Returns the key to read it back with. Never built from the file's name.
  abstract save(data: Buffer): Promise<string>;
  // null when there is nothing under that key.
  abstract read(key: string): Promise<Buffer | null>;
  abstract delete(key: string): Promise<void>;
}

export class LocalStorage extends FileStorage {
  private readonly root: string;

  constructor(directory: string) {
    super();
    this.root = resolve(directory);
  }

  async save(data: Buffer) {
    const key = randomUUID();
    await mkdir(this.root, { recursive: true });
    await writeFile(join(this.root, key), data, { flag: "wx" });
    return key;
  }

  async read(key: string) {
    const path = this.path(key);
    if (!path) return null;
    try {
      return await readFile(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  async delete(key: string) {
    const path = this.path(key);
    if (path) await rm(path, { force: true });
  }

  // Only keys we made, so a key can never point outside the folder.
  private path(key: string) {
    return /^[\da-f-]{36}$/.test(key) ? join(this.root, key) : null;
  }
}
