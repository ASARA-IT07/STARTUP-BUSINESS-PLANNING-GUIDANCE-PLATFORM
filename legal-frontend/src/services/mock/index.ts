import { isApplicable, needsEvidence } from "@/features/checklist/summary";
import { currentUser, isAssistantDown, isReviewOn } from "@/config/features";
import { publishRequirements } from "@/features/review/publish";
import { AUDIT_KEY, createLog } from "@/services/mock/audit-store";
import { createMockReview } from "@/services/mock/review";
import { saveEvidence } from "@/services/mock/evidence-store";
import { UNAVAILABLE } from "@/features/assistant/answer";
import { todayIso } from "@/lib/dates";
import { NotFoundError } from "@/services/errors";
import { ACTIONS_KEY, createMockActions } from "@/services/mock/actions";
import { applySaved, save } from "@/services/mock/checklist-store";
import {
  createMockDeadlines,
  DEADLINES_KEY,
  REMINDERS_KEY,
} from "@/services/mock/deadlines";
import {
  CONVERSATIONS_KEY,
  createMockAssistant,
  FEEDBACK_KEY,
  MESSAGES_KEY,
} from "@/services/mock/assistant";
import { createMockCurator, CURATOR_KEYS } from "@/services/mock/curator";
import { savedRows, saveRows } from "@/services/mock/demo-store";
import {
  createDemoData,
  DEMO_BUSINESSES,
  registeredOnDates,
  statutoryDeadlines,
} from "@/services/mock/demo-data";
import { createMockEvidence } from "@/services/mock/evidence";
import { savedEvidence } from "@/services/mock/evidence-store";
import { createMockKnowledge } from "@/services/mock/knowledge";
import { respond } from "@/services/mock/scenario";
import type { Services } from "@/services/types";
import type { AnswerFeedback } from "@/types/assistant";
import type { ChecklistEntry } from "@/types/requirement";
import type { AuditEntry } from "@/types/review";
import type { SourceVersion } from "@/types/source";

const REQUIREMENTS_KEY = "legal.demo.requirements";
const ITEMS_KEY = "legal.demo.checklist-rows";
// Business facts the demo rules read, beyond the shared business summary.
const EXTRA_FACTS: Record<string, Record<string, string>> = {
  "demo-biz-a": { sells: "food" },
};

export function createMockServices(
  now: () => Date = () => new Date(todayIso()),
  reviewOn: () => boolean = isReviewOn,
  assistantDown: () => boolean = isAssistantDown,
  user: () => string = currentUser,
): Services {
  let cached: ReturnType<typeof createDemoData> | null = null;
  let feedback: AnswerFeedback[] | null = null;
  // Built on first use, not at import, so no date is read while pages are pre-built.
  const db = () => {
    if (!cached) {
      cached = createDemoData(now(), reviewOn());
      cached.requirements = savedRows(REQUIREMENTS_KEY) ?? cached.requirements;
      cached.checklist = savedRows(ITEMS_KEY) ?? cached.checklist;
      applySaved(cached.checklist);
      cached.evidence = savedEvidence() ?? cached.evidence;
      cached.actions = savedRows(ACTIONS_KEY) ?? cached.actions;
      cached.reminders = savedRows(REMINDERS_KEY) ?? cached.reminders;
      cached.conversations =
        savedRows(CONVERSATIONS_KEY) ?? cached.conversations;
      cached.messages = savedRows(MESSAGES_KEY) ?? cached.messages;
      cached.sources = savedRows(CURATOR_KEYS.sources) ?? cached.sources;
      cached.versions = savedRows(CURATOR_KEYS.versions) ?? cached.versions;
      cached.provisions =
        savedRows(CURATOR_KEYS.provisions) ?? cached.provisions;
      cached.requirementDrafts =
        savedRows(CURATOR_KEYS.drafts) ?? cached.requirementDrafts;
      cached.templates = savedRows(CURATOR_KEYS.templates) ?? cached.templates;
      // An answer cut off by a reload can be tried again.
      for (const message of cached.messages) {
        if (message.status === "streaming") {
          message.status = "failed";
          message.content = UNAVAILABLE;
        }
      }
      // Only the owner's deadlines are saved; statutory ones are recalculated.
      const own = savedRows<(typeof cached.deadlines)[number]>(DEADLINES_KEY);
      if (own) {
        cached.deadlines = [
          ...cached.deadlines.filter((d) => d.type === "statutory"),
          ...own,
        ];
      }
      restateDeadlines(cached);
    }
    return cached;
  };

  function restateDeadlines(data: ReturnType<typeof createDemoData>) {
    data.deadlines = [
      ...statutoryDeadlines(
        data.checklist,
        data.requirements,
        registeredOnDates(now()),
      ),
      ...data.deadlines.filter((d) => d.type === "internal"),
    ];
  }

  let audit: AuditEntry[] | null = null;
  const allAudit = () => (audit ??= savedRows(AUDIT_KEY) ?? []);
  const log = createLog(allAudit, user);

  // Publishing or archiving changes what owners have to do.
  const applyPublication = (version: SourceVersion) => {
    const data = db();
    const touched = publishRequirements({
      sourceId: version.sourceId,
      // An archived version leaves nothing behind.
      drafts:
        version.status === "Published"
          ? data.requirementDrafts.filter((d) => d.versionId === version.id)
          : [],
      provisions: data.provisions,
      requirements: data.requirements,
      checklist: data.checklist,
      businesses: DEMO_BUSINESSES,
      facts: (b) => ({
        businessType: b.type,
        location: b.location,
        stage: b.stage,
        ...EXTRA_FACTS[b.businessId],
      }),
      today: todayIso(now()),
    });
    saveRows(REQUIREMENTS_KEY, data.requirements);
    saveRows(ITEMS_KEY, data.checklist);
    touched.forEach(save);
    restateDeadlines(data);
  };

  const ownedBy = <T extends { businessId: string }>(
    rows: T[],
    businessId: string,
  ) => rows.filter((row) => row.businessId === businessId);
  const required = <T>(value: T | undefined): T => {
    if (value === undefined) throw new NotFoundError();
    return value;
  };

  const entries = (businessId: string): ChecklistEntry[] =>
    ownedBy(db().checklist, businessId)
      .map((item) => ({
        item,
        requirement: required(
          db().requirements.find((r) => r.id === item.requirementId),
        ),
      }))
      // Retired requirements leave the list but their records can still be read.
      .filter((e) => e.requirement.status === "Published");
  const entry = (businessId: string, requirementId: string) => ({
    item: required(
      ownedBy(db().checklist, businessId).find(
        (i) => i.requirementId === requirementId,
      ),
    ),
    requirement: required(
      db().requirements.find((r) => r.id === requirementId),
    ),
  });

  // The server rules for D3; the real backend must enforce the same ones.
  const setCompletion = (
    businessId: string,
    requirementId: string,
    complete: boolean,
  ) => {
    const found = entry(businessId, requirementId);
    const { item } = found;
    if (reviewOn() && needsEvidence(found)) {
      throw new Error(
        "This requirement is completed when its evidence is accepted.",
      );
    }
    if (!isApplicable(found))
      throw new Error("This requirement does not currently apply.");
    if ((item.status === "Completed") === complete) {
      throw new Error(
        complete ? "It is already completed." : "It is not completed.",
      );
    }
    const at = todayIso(now());
    item.status = complete ? "Completed" : "Not started";
    item.completedAt = complete ? at : null;
    item.guidanceUpdated = false;
    log(
      "OWNER",
      complete ? "Confirmed complete" : "Reopened",
      "requirement",
      requirementId,
      found.requirement.title,
      businessId,
    );
    item.history.push({
      id: `${item.id}-${item.history.length}`,
      at,
      text: complete ? "Confirmed complete by owner" : "Reopened by owner",
    });
    save(item);
    return found;
  };

  const allFeedback = () => (feedback ??= savedRows(FEEDBACK_KEY) ?? []);

  const evidence = createMockEvidence({
    rows: () => db().evidence,
    items: () => db().checklist,
    entry,
    today: () => todayIso(now()),
    reviewOn,
    user,
    log,
  });

  return {
    review: createMockReview({
      sources: () => db().sources,
      versions: () => db().versions,
      provisions: () => db().provisions,
      drafts: () => db().requirementDrafts,
      templates: () => db().templates,
      evidence: () => db().evidence,
      entry,
      items: () => db().checklist,
      businessName: (id) =>
        DEMO_BUSINESSES.find((b) => b.businessId === id)?.name ?? id,
      getFile: (businessId, id, versionId) =>
        evidence.getFile(businessId, id, versionId),
      audit: allAudit,
      log,
      user,
      today: () => todayIso(now()),
      reviewOn,
      save: () => {
        saveRows(CURATOR_KEYS.sources, db().sources);
        saveRows(CURATOR_KEYS.versions, db().versions);
        saveRows(CURATOR_KEYS.templates, db().templates);
      },
      saveEvidence: (item) => {
        saveEvidence(db().evidence);
        if (item) save(item);
      },
      applyPublication,
    }),
    curator: createMockCurator({
      user,
      log,
      sources: () => db().sources,
      versions: () => db().versions,
      provisions: () => db().provisions,
      drafts: () => db().requirementDrafts,
      templates: () => db().templates,
      requirements: () => db().requirements,
      feedback: allFeedback,
      saveFeedback: () => saveRows(FEEDBACK_KEY, allFeedback()),
      messages: () => db().messages,
      today: () => todayIso(now()),
    }),
    business: {
      // Not affected by the test scenarios: every page needs a business to load.
      listBusinesses: async () => structuredClone(DEMO_BUSINESSES),
    },
    requirements: {
      listChecklist: (businessId) => respond(() => entries(businessId), []),
      getChecklistEntry: (businessId, requirementId) =>
        respond(() => entry(businessId, requirementId)),
      confirmRequirement: (businessId, requirementId) =>
        respond(() => setCompletion(businessId, requirementId, true)),
      reopenRequirement: (businessId, requirementId) =>
        respond(() => setCompletion(businessId, requirementId, false)),
    },
    evidence,
    actions: createMockActions({
      rows: () => db().actions,
      entry,
      today: () => todayIso(now()),
    }),
    deadlines: createMockDeadlines({
      deadlines: () => db().deadlines,
      reminders: () => db().reminders,
      items: () => db().checklist,
      evidence: () => db().evidence,
      actions: () => db().actions,
      today: () => todayIso(now()),
      reviewOn,
    }),
    knowledge: createMockKnowledge({
      sources: () => db().sources,
      versions: () => db().versions,
      provisions: () => db().provisions,
      templates: () => db().templates,
    }),
    assistant: createMockAssistant({
      conversations: () => db().conversations,
      messages: () => db().messages,
      feedback: allFeedback,
      passages: () =>
        db().provisions.flatMap((provision) => {
          const version = db().versions.find(
            (v) => v.id === provision.versionId && v.status === "Published",
          );
          const source = db().sources.find((s) => s.id === version?.sourceId);
          return version && source && provision.kind === "section"
            ? [{ source, version, provision }]
            : [];
        }),
      entries,
      today: () => todayIso(now()),
      isDown: assistantDown,
      // No pauses between words outside a browser, so tests run quickly.
      delay: typeof window === "undefined" ? 0 : 40,
    }),
  };
}

export const mockServices = createMockServices();
