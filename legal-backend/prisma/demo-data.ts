// Entirely fictional content for testing. None of this is real law, and no
// authority here exists. Copied from the frontend's demo data, with evidence
// review off (decision D2 is not yet confirmed), so all evidence is a draft.
import { createHash } from "node:crypto";

// The same name always gives the same UUID, so seeding twice adds nothing.
export function demoId(name: string): string {
  const h = createHash("sha256").update(`nova-demo:${name}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

// Teammates own businesses and users; these ids match the frontend's demo ones.
export const A = "demo-biz-a";
export const B = "demo-biz-b";
export const OWNER = "demo-user";

export function createDemoData(today: Date) {
  const day = (offset: number) => {
    const date = new Date(today.toISOString().slice(0, 10));
    date.setUTCDate(date.getUTCDate() + offset);
    return date;
  };
  const base = (name: string) => ({
    id: demoId(name),
    createdAt: day(-90),
    updatedAt: day(-10),
    createdBy: OWNER,
    isDemo: true,
  });
  const owned = (name: string, businessId: string) => ({
    ...base(name),
    businessId,
  });
  const file = (name: string, originalName: string, mimeType: string) => ({
    id: demoId(`file-${name}`),
    createdBy: OWNER,
    isDemo: true,
    // Demo rows only: there are no file contents until B6.
    storageKey: `demo/${name}/${originalName}`,
    originalName,
    mimeType,
    sizeBytes: 12000,
  });

  const sourceRows = [
    ["src-reg", "Demo Business Registration Act (fictional)", "Registration"],
    ["src-food", "Demo Food Premises Act (fictional)", "Licences"],
    ["src-draft", "Demo Unpublished Act (fictional)", "Tax"],
    ["src-fee", "Demo Yearly Fee Rules (fictional)", "Tax"],
    ["src-waste", "Demo Waste Rules (fictional)", "Licences"],
  ] as const;
  const sources = sourceRows.map(([key, title, category]) => ({
    ...base(key),
    title,
    type: "Act" as const,
    authority: "Demo Authority (fictional)",
    officialRef: `DEMO-${key}`,
    category,
    officialUrl: "",
    enactmentDate: day(-400),
    effectiveDate: day(-200),
    lastReviewedAt: day(key === "src-food" ? -400 : -30),
  }));
  const files = sourceRows.map(([key]) =>
    file(key, `${key}-demo.pdf`, "application/pdf"),
  );

  const versionRows = [
    ["ver-reg-1", "src-reg", 1, "Superseded"],
    ["ver-reg-2", "src-reg", 2, "Published"],
    ["ver-food-1", "src-food", 1, "Published"],
    ["ver-draft-1", "src-draft", 1, "Draft"],
    ["ver-fee-1", "src-fee", 1, "Returned"],
    ["ver-waste-1", "src-waste", 1, "Submitted"],
  ] as const;
  const versions = versionRows.map(([key, source, versionNo, status]) => {
    const waiting = status === "Submitted";
    const published = status === "Published" || status === "Superseded";
    return {
      ...base(key),
      sourceId: demoId(source),
      versionNo,
      status,
      effectiveFrom: day(-200 + versionNo),
      fileId: demoId(`file-${source}`),
      submittedBy:
        status === "Draft" ? null : waiting ? "demo-person-b" : "demo-curator",
      reviewedBy: status === "Draft" || waiting ? null : "demo-reviewer",
      publishedAt: published ? day(-180) : null,
      comment:
        status === "Returned"
          ? "Sample comment: section 1 is missing its official number."
          : null,
    };
  });

  const provision = (
    key: string,
    version: string,
    number: string,
    heading: string,
    parent: string | null = null,
    text = `Fictional wording for "${heading}". It creates no real duty.`,
  ) => ({
    ...base(key),
    versionId: demoId(version),
    parentId: parent ? demoId(parent) : null,
    kind: "section" as "part" | "section",
    number,
    heading,
    text,
    order: Number(number) * 10,
  });
  const provisions = [
    {
      ...provision("prov-reg-part", "ver-reg-2", "1", "Demo registration"),
      kind: "part" as const,
      text: "",
      order: 0,
    },
    provision(
      "prov-reg-1",
      "ver-reg-2",
      "1",
      "Registering a demo business",
      "prov-reg-part",
    ),
    provision(
      "prov-reg-2",
      "ver-reg-2",
      "2",
      "Demo yearly return",
      "prov-reg-part",
    ),
    provision(
      "prov-reg-old-1",
      "ver-reg-1",
      "1",
      "Listing a demo business",
      null,
      "Old wording of this fictional rule. It creates no real duty.",
    ),
    provision("prov-food-1", "ver-food-1", "1", "Demo premises permit"),
    provision("prov-draft-1", "ver-draft-1", "1", "Unpublished demo rule"),
    provision("prov-fee-1", "ver-fee-1", "1", "Demo yearly fee"),
    provision("prov-waste-1", "ver-waste-1", "1", "Demo waste bins"),
  ];

  const cites = {
    registration: ["ver-reg-2", "prov-reg-1", "Demo Registration Act, s. 1"],
    yearly: ["ver-reg-2", "prov-reg-2", "Demo Registration Act, s. 2"],
    premises: ["ver-food-1", "prov-food-1", "Demo Food Premises Act, s. 1"],
    fee: ["ver-fee-1", "prov-fee-1", "Demo Yearly Fee Rules, s. 1"],
    waste: ["ver-waste-1", "prov-waste-1", "Demo Waste Rules, s. 1"],
  } as const;
  interface Row {
    key: string;
    title: string;
    category: string;
    cite: keyof typeof cites;
    stepOrder?: number;
    condition?: { fact: string; equals: string };
    evidenceKey?: string;
    daysAfter?: number;
  }
  const rows: Row[] = [
    {
      key: "req-register",
      title: "Register the demo business",
      category: "Registration",
      cite: "registration",
      evidenceKey: "ev-register",
      stepOrder: 2,
    },
    {
      key: "req-name",
      title: "Reserve a demo business name",
      category: "Registration",
      cite: "registration",
      stepOrder: 1,
    },
    {
      key: "req-display",
      title: "Display the demo certificate",
      category: "Registration",
      cite: "registration",
      stepOrder: 3,
    },
    {
      key: "req-export",
      title: "Hold a demo export permit",
      category: "Licences",
      cite: "premises",
      condition: { fact: "importsExports", equals: "yes" },
    },
    {
      key: "req-return",
      title: "File the demo yearly return",
      category: "Tax",
      cite: "yearly",
      daysAfter: 365,
    },
    {
      key: "req-premises",
      title: "Hold a demo premises permit",
      category: "Licences",
      cite: "premises",
      condition: { fact: "handlesFood", equals: "yes" },
      evidenceKey: "ev-premises",
    },
    // The last two are not published yet.
    {
      key: "req-fee",
      title: "Pay the demo yearly fee",
      category: "Tax",
      cite: "fee",
    },
    {
      key: "req-waste",
      title: "Keep a demo waste bin",
      category: "Licences",
      cite: "waste",
    },
  ];
  const requirements = rows.map(({ key, stepOrder }) => ({
    ...base(key),
    code: key.toUpperCase(),
    stepOrder: stepOrder ?? null,
  }));
  const revisions = rows.map((row) => {
    const [version, prov, label] = cites[row.cite];
    const dated = row.daysAfter !== undefined;
    return {
      ...base(`rev-${row.key}`),
      requirementId: demoId(row.key),
      versionId: demoId(version),
      title: row.title,
      category: row.category,
      explanation: `Sample only: "${row.title}" is made up and is not a legal duty.`,
      applicabilityRule: { allOf: row.condition ? [row.condition] : [] },
      dateDaysAfter: row.daysAfter ?? null,
      dateAnchorFact: dated ? "registeredOn" : null,
      dateProvisionId: dated ? demoId(prov) : null,
      dateLabel: dated ? label : null,
    };
  });
  const citations = rows.map(({ key, cite }) => ({
    revisionId: demoId(`rev-${key}`),
    provisionId: demoId(cites[cite][1]),
    label: cites[cite][2],
  }));
  const evidenceRules = rows.flatMap(({ key, evidenceKey }) =>
    evidenceKey
      ? [
          {
            id: demoId(`rule-${evidenceKey}`),
            revisionId: demoId(`rev-${key}`),
            ruleKey: evidenceKey,
            description: "Demo certificate (sample)",
            required: true,
          },
        ]
      : [],
  );

  const itemRows = [
    ["item-a1", A, "req-register", "Completed", "applies"],
    ["item-a0", A, "req-name", "Completed", "applies"],
    ["item-a4", A, "req-display", "Not_started", "applies"],
    ["item-a5", A, "req-export", "Not_applicable", "not_applicable"],
    ["item-a2", A, "req-return", "In_progress", "applies"],
    ["item-a3", A, "req-premises", "Evidence_required", "applies"],
    ["item-b0", B, "req-name", "In_progress", "applies"],
    ["item-b4", B, "req-display", "Not_started", "applies"],
    ["item-b1", B, "req-register", "Evidence_required", "applies"],
    ["item-b2", B, "req-return", "Not_started", "applies"],
    ["item-b3", B, "req-premises", "Not_started", "unknown"],
  ] as const;
  const reasons = {
    applies: "Sample match for this demo business.",
    unknown: "Tell us whether you sell food.",
    not_applicable: "This demo business does not export.",
  };
  const items = itemRows.map(
    ([key, business, requirement, status, applicability]) => ({
      ...owned(key, business),
      requirementId: demoId(requirement),
      status,
      applicability,
      reasonText: reasons[applicability],
      completedAt: status === "Completed" ? day(-20) : null,
    }),
  );

  const evidenceRows = [
    ["evd-a1", A, "item-a1", "ev-register", "Demo registration certificate"],
    ["evd-a2", A, "item-a3", "ev-premises", "Demo permit scan"],
    ["evd-b1", B, "item-b1", "ev-register", "Demo registration letter"],
  ] as const;
  for (const [key] of evidenceRows) {
    files.push(file(key, "demo-certificate.pdf", "application/pdf"));
  }
  const evidence = evidenceRows.map(([key, business, item, rule, title]) => ({
    ...owned(key, business),
    checklistItemId: demoId(item),
    ruleKey: rule,
    title,
    description: "Sample file record.",
    category: "Certificate",
    referenceNo: `DEMO-${key}`,
    issueDate: day(-100),
    expiryDate: key === "evd-a1" ? day(200) : null,
  }));
  const evidenceVersions = evidenceRows.map(([key, business]) => ({
    ...owned(`${key}-v1`, business),
    evidenceId: demoId(key),
    fileId: demoId(`file-${key}`),
    versionNo: 1,
  }));

  const actions = (
    [
      ["act-a1", A, "Submit the demo permit", "req-premises", 14],
      ["act-b1", B, "Correct the demo registration letter", "req-register", -3],
    ] as const
  ).map(([key, business, title, requirement, due]) => ({
    ...owned(key, business),
    title,
    description: "Sample action.",
    origin: "gap" as const,
    requirementId: demoId(requirement),
    priority: due < 0 ? ("High" as const) : ("Medium" as const),
    dueDate: day(due),
    notes: "",
  }));

  // Statutory dates are worked out from the date rule, never typed in.
  // "Registered on" will come from teammates.
  const registeredOn = { [A]: -345, [B]: -372 };
  const statutory = (
    [
      ["item-a2", A],
      ["item-b2", B],
    ] as const
  ).map(([item, business]) => ({
    ...owned(`ddl-${item}`, business),
    type: "statutory" as const,
    title: "File the demo yearly return",
    dueDate: day(registeredOn[business] + 365),
    requirementId: demoId("req-return"),
    citationProvisionId: demoId("prov-reg-2"),
    citationLabel: cites.yearly[2],
  }));
  const internal = (
    [
      ["ddl-a-int", A, "Demo internal check", 45],
      ["ddl-b-int", B, "Demo paperwork review", 0],
    ] as const
  ).map(([key, business, title, due]) => ({
    ...owned(key, business),
    type: "internal" as const,
    title,
    dueDate: day(due),
  }));
  const reminders = (
    [
      [A, "ddl-a-int", 1],
      [B, "ddl-b-int", 0],
    ] as const
  ).map(([business, target, due]) => ({
    ...owned(`rem-${business}`, business),
    userId: OWNER,
    targetType: "deadline" as const,
    targetId: demoId(target),
    remindAt: day(due),
  }));

  const both = ["Food retail", "Services"];
  const templateRows = [
    ["tpl-register", "Demo registration letter", both, "req-register"],
    ["tpl-food", "Demo kitchen log", ["Food retail"], "req-premises"],
    ["tpl-draft", "Demo unapproved form", both, "req-name"],
  ] as const;
  for (const [key] of templateRows) {
    files.push(file(key, `${key}-sample.txt`, "text/plain"));
  }
  const templates = templateRows.map(([key]) => ({
    ...base(key),
    sourceId: demoId("src-reg"),
  }));
  const templateVersions = templateRows.map(
    ([key, title, businessTypes, requirement]) => {
      const draft = key === "tpl-draft";
      return {
        ...base(`${key}-v1`),
        templateId: demoId(key),
        versionNo: 1,
        versionDate: day(-60),
        title,
        businessTypes: [...businessTypes],
        status: draft ? ("Draft" as const) : ("Published" as const),
        fileId: demoId(`file-${key}`),
        submittedBy: draft ? null : "demo-curator",
        reviewedBy: draft ? null : "demo-reviewer",
        requirements: { connect: [{ id: demoId(requirement) }] },
      };
    },
  );

  const chats = [
    [A, "Demo permit question", "premises"],
    [B, "Demo return question", "yearly"],
  ] as const;
  const conversations = chats.map(([business, title]) => ({
    ...owned(`conv-${business}`, business),
    userId: OWNER,
    title,
    lastMessageAt: day(-2),
  }));
  const messages = chats.flatMap(([business]) => {
    const common = {
      conversationId: demoId(`conv-${business}`),
      status: "done" as const,
    };
    return [
      {
        ...owned(`conv-${business}-q`, business),
        ...common,
        role: "user" as const,
        content: "What does the demo source say?",
      },
      {
        ...owned(`conv-${business}-a`, business),
        ...common,
        // One second later, so the question sorts first.
        createdAt: new Date(day(-90).getTime() + 1000),
        role: "assistant" as const,
        content: "Sample answer based on a fictional source [1].",
      },
    ];
  });
  const messageCitations = chats.map(([business, , cite]) => {
    const [version, prov, label] = cites[cite];
    return {
      ...owned(`cit-${business}`, business),
      messageId: demoId(`conv-${business}-a`),
      versionId: demoId(version),
      provisionId: demoId(prov),
      label,
      versionDate: day(-180),
    };
  });

  const entry = (
    key: string,
    targetType: "source_version" | "checklist_item" | "evidence",
    businessId: string | null,
    text: string,
    offset: number,
  ) => ({
    id: demoId(`h-${key}`),
    at: day(offset),
    targetType,
    targetId: demoId(key),
    businessId,
    text,
    isDemo: true,
  });
  const history = [
    ...versionRows.map(([key]) =>
      entry(key, "source_version", null, "Draft created", -90),
    ),
    ...itemRows.map(([key, business]) =>
      entry(key, "checklist_item", business, "Added to your checklist", -90),
    ),
    ...evidenceRows.map(([key, business]) =>
      entry(key, "evidence", business, "Uploaded demo file", -40),
    ),
  ];

  return {
    files,
    sources,
    versions,
    provisions,
    requirements,
    revisions,
    citations,
    evidenceRules,
    items,
    evidence,
    evidenceVersions,
    actions,
    deadlines: [...statutory, ...internal],
    reminders,
    templates,
    templateVersions,
    conversations,
    messages,
    messageCitations,
    history,
  };
}
