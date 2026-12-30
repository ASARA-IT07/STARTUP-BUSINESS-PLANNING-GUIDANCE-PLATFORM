import { saveRows } from "@/legal/services/mock/demo-store";
import type { Role } from "@/legal/types/auth";
import type { AuditEntry } from "@/legal/types/review";

export const AUDIT_KEY = "legal.demo.audit";

export type Log = (
  role: Role,
  action: string,
  entityType: AuditEntry["entityType"],
  entityId: string,
  label: string,
  businessId?: string | null,
) => void;

// Entries are only ever added. Nothing edits or removes them.
export const createLog =
  (rows: () => AuditEntry[], user: () => string): Log =>
  (role, action, entityType, entityId, label, businessId = null) => {
    const at = new Date().toISOString();
    rows().push({
      id: `aud-${crypto.randomUUID()}`,
      createdAt: at,
      updatedAt: at,
      createdBy: user(),
      isDemo: true,
      actorId: user(),
      role,
      action,
      entityType,
      entityId,
      label,
      businessId,
    });
    saveRows(AUDIT_KEY, rows());
  };
