import { BadRequestException } from "@nestjs/common";
import { createHash } from "node:crypto";
import type { PrismaService } from "../../database/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import {
  checkFile,
  MIME,
  type FileType,
  type UploadedFileData,
} from "./file-check.js";
import type { FileStorage } from "./file-storage.js";

// Checks and saves a file, then runs the database work in one transaction. If
// that fails, the saved file is removed again.
export async function withStoredFile<T>(
  { db, storage }: { db: PrismaService; storage: FileStorage },
  userId: string,
  file: UploadedFileData | undefined,
  allowed: FileType[],
  work: (
    tx: Prisma.TransactionClient,
    fileId: string,
    name: string,
  ) => Promise<T>,
) {
  const checked = checkFile(file, allowed);
  if ("error" in checked) throw new BadRequestException(checked.error);
  const data = file!.buffer;
  const storageKey = await storage.save(data);
  try {
    return await db.$transaction(async (tx) => {
      const stored = await tx.storedFile.create({
        data: {
          createdBy: userId,
          isDemo: true,
          storageKey,
          originalName: checked.name,
          mimeType: MIME[checked.type],
          sizeBytes: data.length,
          sha256: createHash("sha256").update(data).digest("hex"),
        },
      });
      return work(tx, stored.id, checked.name);
    });
  } catch (error) {
    await storage.delete(storageKey);
    throw error;
  }
}

// Removes a file's row once nothing points at it. Returns the key to delete from
// storage after the transaction has succeeded.
export async function forgetUnusedFile(
  tx: Prisma.TransactionClient,
  fileId: string | null,
) {
  if (!fileId) return null;
  const file = await tx.storedFile.findFirst({
    where: {
      id: fileId,
      sourceVersions: { none: {} },
      templateVersions: { none: {} },
      evidenceVersions: { none: {} },
    },
  });
  if (!file) return null;
  await tx.storedFile.delete({ where: { id: fileId } });
  return file.storageKey;
}
