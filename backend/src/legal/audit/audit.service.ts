import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Role } from "../auth/current-user.js";

export interface AuditRecord {
  actorId: string;
  // The role the person was acting in.
  role: Role;
  action: string;
  entityType:
    "source_version" | "template" | "evidence" | "requirement" | "action";
  entityId: string;
  label: string;
  businessId?: string;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
}

// Administrators of legal sources may not read a business's evidence or plans, so
// the list keeps who, what kind and when, without titles or file names.
const PRIVATE: Record<string, string> = {
  evidence: "Private evidence",
  action: "Private action",
};
const withoutFileName = (action: string) =>
  action.replace(/^(Uploaded|File replaced) .*/s, "$1");

// Real accounts. Legal's test people have ids such as "demo-admin".
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

@Injectable()
export class AuditService {
  constructor(private readonly db: PrismaService) {}

  // Pass the transaction, so a change and its audit entry are saved together.
  async record(tx: Prisma.TransactionClient, entry: AuditRecord) {
    // Demo content only for now (D12).
    await tx.auditEntry.create({ data: { ...entry, isDemo: true } });
  }

  async list() {
    const rows = await this.db.auditEntry.findMany({
      orderBy: { at: "desc" },
      take: 500,
    });
    const names = await this.staffNames(rows);
    return rows.map(({ at, ...row }) => ({
      ...row,
      actorName: names.get(row.actorId) ?? null,
      label: PRIVATE[row.entityType] ?? row.label,
      action:
        row.entityType === "evidence"
          ? withoutFileName(row.action)
          : row.action,
      createdBy: row.actorId,
      createdAt: at.toISOString(),
      updatedAt: at.toISOString(),
    }));
  }

  // Curators and administrators are named. An owner is not: their records are
  // private, so the list says only which role it was.
  private async staffNames(rows: { actorId: string; role: Role }[]) {
    const ids = rows
      .filter((row) => row.role !== "OWNER" && UUID.test(row.actorId))
      .map((row) => row.actorId);
    const users = await this.db.user.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, fullName: true },
    });
    return new Map(users.map((user) => [user.id, user.fullName]));
  }
}
