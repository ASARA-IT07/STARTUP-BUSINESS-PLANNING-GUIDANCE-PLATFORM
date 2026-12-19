import { ConflictException, NotFoundException } from "@nestjs/common";
import type { Prisma, VersionStatus } from "../../generated/prisma/client.js";
import { statusText } from "./source.views.js";

export async function findVersion(
  db: Prisma.TransactionClient,
  versionId: string,
) {
  const version = await db.sourceVersion.findUnique({
    where: { id: versionId },
    include: { source: true },
  });
  if (!version) throw new NotFoundException();
  return version;
}

// Changes a version only if it is still in one of the expected states. Doing the
// check and the change in one statement means two requests cannot both win.
export async function changeVersion(
  tx: Prisma.TransactionClient,
  versionId: string,
  from: VersionStatus[],
  data: Prisma.SourceVersionUpdateManyMutationInput,
) {
  const { count } = await tx.sourceVersion.updateMany({
    where: { id: versionId, status: { in: from } },
    data,
  });
  if (count === 1) return;
  const { status } = await findVersion(tx, versionId);
  throw new ConflictException(`This version is ${statusText(status)}.`);
}
