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
    return rows.map(({ at, ...row }) => ({
      ...row,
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
}
