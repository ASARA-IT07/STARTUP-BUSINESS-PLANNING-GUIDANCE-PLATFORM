// Entirely fictional content for testing. None of this is real law, and no authority here exists.
import type { LegalAction } from "@/types/action";
import type { Conversation, Message } from "@/types/assistant";
import type { BusinessSummary } from "@/types/business";
import type { Citation } from "@/types/common";
import type { RequirementDraft } from "@/types/curator";
import type { Deadline, Reminder } from "@/types/deadline";
import type { Evidence } from "@/types/evidence";
import type { ChecklistItem, LegalRequirement } from "@/types/requirement";
import type { LegalSource, Provision, SourceVersion } from "@/types/source";
import type {
  ChecklistStatus,
  EvidenceStatus,
  SourceVersionStatus,
} from "@/types/status";
import type { DocumentTemplate } from "@/types/template";

const A = "demo-biz-a";
const B = "demo-biz-b";

export const DEMO_BUSINESSES: BusinessSummary[] = [
  {
    businessId: A,
    name: "Demo Bakery",
    type: "Food retail",
    location: "Demo City",
    stage: "Starting",
    classification: {
      sells: "products",
      revenueModel: "Direct sales",
      employeeCount: 3,
      handlesFood: true,
      handlesAlcohol: false,
      importsExports: false,
      handlesCustomerData: true,
    },
  },
  {
    businessId: B,
    name: "Demo Design Studio",
    type: "Services",
    location: "Sample Town",
    stage: "Operating",
    // Some answers are left empty on purpose, to show "Applicability unknown".
    classification: {
      sells: "services",
      revenueModel: null,
      employeeCount: null,
      handlesFood: null,
      handlesAlcohol: null,
      importsExports: false,
      handlesCustomerData: true,
    },
  },
];

// Dates are set relative to "today" so there are always overdue and upcoming examples.
// With review off nothing can have been submitted, so all evidence is a draft.
export function createDemoData(today: Date, reviewOn = true) {
  const day = (offset: number) => {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  };
  const base = (id: string) => ({
    id,
    createdAt: day(-90),
    updatedAt: day(-10),
    createdBy: "demo-user",
    isDemo: true,
  });
  const owned = (id: string, businessId: string) => ({
    ...base(id),
    businessId,
  });

  const source = (
    id: string,
    title: string,
    category: string,
  ): LegalSource => ({
    ...base(id),
    title,
    type: "Act",
    authority: "Demo Authority (fictional)",
    officialRef: `DEMO-${id}`,
    category,
    officialUrl: "",
    enactmentDate: day(-400),
    effectiveDate: day(-200),
    fileName: `${id}-demo.pdf`,
    lastReviewedAt: day(id === "src-food" ? -400 : -30),
  });
  const version = (
    id: string,
    sourceId: string,
    versionNo: number,
    status: SourceVersionStatus,
  ): SourceVersion => ({
    ...base(id),
    sourceId,
    versionNo,
    status,
    effectiveFrom: day(-200 + versionNo),
    submittedBy: status === "Draft" ? null : "demo-curator",
    reviewedBy: status === "Draft" ? null : "demo-reviewer",
    publishedAt: ["Draft", "Returned"].includes(status) ? null : day(-180),
    comment:
      status === "Returned"
        ? "Sample comment: section 1 is missing its official number."
        : null,
    revision: 1,
    history: [{ id: `${id}-h`, at: day(-90), text: "Draft created" }],
  });
  const provision = (
    id: string,
    versionId: string,
    number: string,
    heading: string,
    extra: Partial<Provision> = {},
  ): Provision => ({
    ...base(id),
    versionId,
    parentId: null,
    kind: "section",
    number,
    heading,
    text: `Fictional wording for "${heading}". It creates no real duty.`,
    order: Number(number) * 10,
    ...extra,
  });

  const sources = [
    source(
      "src-reg",
      "Demo Business Registration Act (fictional)",
      "Registration",
    ),
    source("src-food", "Demo Food Premises Act (fictional)", "Licences"),
    source("src-draft", "Demo Unpublished Act (fictional)", "Tax"),
    source("src-fee", "Demo Yearly Fee Rules (fictional)", "Tax"),
    source("src-waste", "Demo Waste Rules (fictional)", "Licences"),
  ];
  const versions = [
    version("ver-reg-1", "src-reg", 1, "Superseded"),
    version("ver-reg-2", "src-reg", 2, "Published"),
    version("ver-food-1", "src-food", 1, "Published"),
    version("ver-draft-1", "src-draft", 1, "Draft"),
    version("ver-fee-1", "src-fee", 1, "Returned"),
    {
      ...version("ver-waste-1", "src-waste", 1, "Submitted"),
      submittedBy: "demo-person-b",
      reviewedBy: null,
      publishedAt: null,
    },
  ];
  const part = (id: string, versionId: string) =>
    provision(id, versionId, "1", "Demo registration", {
      kind: "part",
      text: "",
      order: 0,
    });
  const provisions = [
    part("prov-reg-part", "ver-reg-2"),
    provision("prov-reg-1", "ver-reg-2", "1", "Registering a demo business", {
      parentId: "prov-reg-part",
    }),
    provision("prov-reg-2", "ver-reg-2", "2", "Demo yearly return", {
      parentId: "prov-reg-part",
    }),
    provision("prov-reg-old-1", "ver-reg-1", "1", "Listing a demo business", {
      text: "Old wording of this fictional rule. It creates no real duty.",
    }),
    provision("prov-food-1", "ver-food-1", "1", "Demo premises permit"),
    provision("prov-draft-1", "ver-draft-1", "1", "Unpublished demo rule"),
    provision("prov-fee-1", "ver-fee-1", "1", "Demo yearly fee"),
    provision("prov-waste-1", "ver-waste-1", "1", "Demo waste bins"),
  ];

  const cite = (
    sourceId: string,
    versionId: string,
    provisionId: string,
    label: string,
  ): Citation => ({ sourceId, versionId, provisionId, label });
  const registration = cite(
    "src-reg",
    "ver-reg-2",
    "prov-reg-1",
    "Demo Registration Act, s. 1",
  );
  const yearly = cite(
    "src-reg",
    "ver-reg-2",
    "prov-reg-2",
    "Demo Registration Act, s. 2",
  );
  const premises = cite(
    "src-food",
    "ver-food-1",
    "prov-food-1",
    "Demo Food Premises Act, s. 1",
  );

  const requirement = (
    id: string,
    title: string,
    category: string,
    citation: Citation,
    extra: Partial<LegalRequirement> = {},
  ): LegalRequirement => ({
    ...base(id),
    code: id.toUpperCase(),
    title,
    category,
    explanation: `Sample only: "${title}" is made up and is not a legal duty.`,
    applicabilityRule: { allOf: [] },
    evidenceRules: [],
    dateRule: null,
    citations: [citation],
    status: "Published",
    stepOrder: null,
    ...extra,
  });
  const proof = (id: string) => [
    { id, description: "Demo certificate (sample)", required: true },
  ];
  const requirements = [
    requirement(
      "req-register",
      "Register the demo business",
      "Registration",
      registration,
      {
        evidenceRules: proof("ev-register"),
        stepOrder: 2,
      },
    ),
    requirement(
      "req-name",
      "Reserve a demo business name",
      "Registration",
      registration,
      {
        stepOrder: 1,
      },
    ),
    requirement(
      "req-display",
      "Display the demo certificate",
      "Registration",
      registration,
      {
        stepOrder: 3,
      },
    ),
    requirement(
      "req-export",
      "Hold a demo export permit",
      "Licences",
      premises,
      {
        applicabilityRule: {
          allOf: [{ fact: "importsExports", equals: "yes" }],
        },
      },
    ),
    requirement("req-return", "File the demo yearly return", "Tax", yearly, {
      dateRule: {
        daysAfter: 365,
        anchorFact: "registeredOn",
        citation: yearly,
      },
    }),
    requirement(
      "req-premises",
      "Hold a demo premises permit",
      "Licences",
      premises,
      {
        applicabilityRule: { allOf: [{ fact: "handlesFood", equals: "yes" }] },
        evidenceRules: proof("ev-premises"),
      },
    ),
  ];
  // The date statutory deadlines count from. Not part of the D4 contract yet.
  const registeredOn = registeredOnDates(today);

  const item = (
    id: string,
    businessId: string,
    requirementId: string,
    status: ChecklistStatus,
    extra: Partial<ChecklistItem> = {},
  ): ChecklistItem => ({
    ...owned(id, businessId),
    requirementId,
    status,
    applicability: "applies",
    reasonText: "Sample match for this demo business.",
    completedAt: status === "Completed" ? day(-20) : null,
    history: [
      { id: `${id}-added`, at: day(-90), text: "Added to your checklist" },
      ...(status === "Completed"
        ? [{ id: `${id}-done`, at: day(-20), text: "Completed" }]
        : []),
    ],
    ...extra,
  });
  const checklist = [
    item("item-a1", A, "req-register", "Completed"),
    item("item-a0", A, "req-name", "Completed"),
    item("item-a4", A, "req-display", "Not started"),
    item("item-a5", A, "req-export", "Not applicable", {
      applicability: "not_applicable",
      reasonText: "This demo business does not export.",
    }),
    item("item-b0", B, "req-name", "In progress"),
    item("item-b4", B, "req-display", "Not started"),
    item("item-a2", A, "req-return", "In progress"),
    item("item-a3", A, "req-premises", "Evidence required"),
    item(
      "item-b1",
      B,
      "req-register",
      reviewOn ? "Needs attention" : "Evidence required",
    ),
    item("item-b2", B, "req-return", "Not started"),
    item("item-b3", B, "req-premises", "Not started", {
      applicability: "unknown",
      reasonText: "Tell us whether you sell food.",
    }),
  ];

  const evidenceRecord = (
    id: string,
    businessId: string,
    checklistItemId: string,
    reviewedStatus: EvidenceStatus,
    title: string,
    status: EvidenceStatus = reviewOn ? reviewedStatus : "Draft",
  ): Evidence => ({
    ...owned(id, businessId),
    checklistItemId,
    title,
    ruleId: checklistItemId === "item-a3" ? "ev-premises" : "ev-register",
    description: "Sample file record.",
    category: "Certificate",
    referenceNo: `DEMO-${id}`,
    issueDate: day(-100),
    expiryDate: reviewedStatus === "Accepted" ? day(200) : null,
    status,
    versions: [
      {
        id: `${id}-v1`,
        versionNo: 1,
        fileName: "demo-certificate.pdf",
        mimeType: "application/pdf",
        sizeBytes: 12000,
        uploadedAt: day(-40),
        submittedAt: status === "Draft" ? null : day(-30),
        reviewComment:
          status === "Returned" ? "Sample comment: the scan is cut off." : null,
      },
    ],
    history: [{ id: `${id}-up`, at: day(-40), text: "Uploaded demo file" }],
  });
  const evidence = [
    evidenceRecord(
      "evd-a1",
      A,
      "item-a1",
      "Accepted",
      "Demo registration certificate",
    ),
    evidenceRecord("evd-a2", A, "item-a3", "Draft", "Demo permit scan"),
    evidenceRecord(
      "evd-b1",
      B,
      "item-b1",
      "Returned",
      "Demo registration letter",
    ),
  ];

  const action = (
    id: string,
    businessId: string,
    title: string,
    requirementId: string,
    due: number,
  ): LegalAction => ({
    ...owned(id, businessId),
    title,
    description: "Sample action.",
    origin: "gap",
    requirementId,
    evidenceId: null,
    priority: due < 0 ? "High" : "Medium",
    startDate: null,
    dueDate: day(due),
    status: "To do",
    notes: "",
    completedAt: null,
  });
  const actions = [
    action("act-a1", A, "Submit the demo permit", "req-premises", 14),
    action(
      "act-b1",
      B,
      "Correct the demo registration letter",
      "req-register",
      -3,
    ),
  ];

  const statutory = statutoryDeadlines(checklist, requirements, registeredOn);
  const internal = (
    id: string,
    businessId: string,
    title: string,
    due: number,
  ): Deadline => ({
    ...owned(id, businessId),
    type: "internal",
    title,
    dueDate: day(due),
    requirementId: null,
    actionId: null,
    evidenceId: null,
    citation: null,
    done: false,
  });
  const deadlines = [
    ...statutory,
    internal("ddl-a-int", A, "Demo internal check", 45),
    internal("ddl-b-int", B, "Demo paperwork review", 0),
  ];
  const reminders: Reminder[] = [A, B].map((businessId) => ({
    ...owned(`rem-${businessId}`, businessId),
    userId: "demo-user",
    targetType: "deadline",
    targetId: businessId === A ? "ddl-a-int" : "ddl-b-int",
    remindAt: day(businessId === A ? 1 : 0),
    status: "pending",
  }));

  const template = (
    id: string,
    title: string,
    businessTypes: string[],
    status: SourceVersionStatus,
    requirementId: string,
  ): DocumentTemplate => ({
    ...base(id),
    title,
    businessTypes,
    sourceId: "src-reg",
    requirementIds: [requirementId],
    comment: null,
    replacesId: null,
    versionNo: 1,
    versionDate: day(-60),
    fileName: `${id}-sample.txt`,
    status,
  });
  const templates = [
    template(
      "tpl-register",
      "Demo registration letter",
      ["Food retail", "Services"],
      "Published",
      "req-register",
    ),
    template(
      "tpl-food",
      "Demo kitchen log",
      ["Food retail"],
      "Published",
      "req-premises",
    ),
    template(
      "tpl-draft",
      "Demo unapproved form",
      ["Food retail", "Services"],
      "Draft",
      "req-name",
    ),
  ];

  const conversations: Conversation[] = [A, B].map((businessId) => ({
    ...owned(`conv-${businessId}`, businessId),
    title: businessId === A ? "Demo permit question" : "Demo return question",
    archivedAt: null,
    pinned: false,
    lastMessageAt: day(-2),
  }));
  const messages: Message[] = conversations.flatMap((conversation) => {
    const cited = conversation.businessId === A ? premises : yearly;
    const common = { conversationId: conversation.id, status: "done" as const };
    return [
      {
        ...owned(`${conversation.id}-q`, conversation.businessId),
        ...common,
        role: "user" as const,
        content: "What does the demo source say?",
        citations: [],
      },
      {
        ...owned(`${conversation.id}-a`, conversation.businessId),
        ...common,
        role: "assistant" as const,
        content: "Sample answer based on a fictional source [1].",
        citations: [{ ...cited, versionDate: day(-180) }],
      },
    ];
  });

  // What the curator is still writing. Owners never see these.
  const requirementDrafts: RequirementDraft[] = [
    // Published versions keep the requirements they were published with.
    ...requirements.map((r) => ({
      ...structuredClone(r),
      id: `reqd-${r.id}`,
      versionId: r.citations[0].versionId,
      basedOn: r.id,
    })),
    {
      ...requirement(
        "reqd-fee",
        "Pay the demo yearly fee",
        "Tax",
        cite(
          "src-fee",
          "ver-fee-1",
          "prov-fee-1",
          "Demo Yearly Fee Rules, s. 1",
        ),
      ),
      status: "Draft",
      versionId: "ver-fee-1",
      basedOn: null,
    },
    {
      ...requirement(
        "reqd-waste",
        "Keep a demo waste bin",
        "Licences",
        cite(
          "src-waste",
          "ver-waste-1",
          "prov-waste-1",
          "Demo Waste Rules, s. 1",
        ),
      ),
      status: "Draft",
      versionId: "ver-waste-1",
      basedOn: null,
    },
  ];

  return {
    requirementDrafts,
    sources,
    versions,
    provisions,
    requirements,
    checklist,
    evidence,
    actions,
    deadlines,
    reminders,
    templates,
    conversations,
    messages,
  };
}

// A business fact the date rules count from. It will come from teammates.
export function registeredOnDates(today: Date): Record<string, string> {
  const day = (offset: number) => {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  };
  return { [A]: day(-345), [B]: day(-372) };
}

// Statutory deadlines are calculated from date rules, never typed in.
export function statutoryDeadlines(
  checklist: ChecklistItem[],
  requirements: LegalRequirement[],
  registeredOn: Record<string, string>,
): Deadline[] {
  return checklist.flatMap((entry) => {
    const found = requirements.find((r) => r.id === entry.requirementId);
    const rule = found?.dateRule;
    const anchor = registeredOn[entry.businessId];
    if (!found || found.status !== "Published" || !rule || !anchor) return [];
    if (entry.applicability !== "applies") return [];
    const due = new Date(anchor);
    due.setUTCDate(due.getUTCDate() + rule.daysAfter);
    return [
      {
        id: `ddl-${entry.id}`,
        businessId: entry.businessId,
        createdAt: entry.createdAt,
        updatedAt: entry.updatedAt,
        createdBy: entry.createdBy,
        isDemo: entry.isDemo,
        type: "statutory" as const,
        title: found.title,
        dueDate: due.toISOString().slice(0, 10),
        requirementId: found.id,
        actionId: null,
        evidenceId: null,
        citation: rule.citation,
        done: false,
      },
    ];
  });
}
