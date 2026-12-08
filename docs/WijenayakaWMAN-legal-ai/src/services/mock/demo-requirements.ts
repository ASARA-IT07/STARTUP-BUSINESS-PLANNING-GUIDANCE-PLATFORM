import type { RequirementDefinition } from "@/types/requirements";

export const demoRequirementDefinitions: RequirementDefinition[] = [
  {
    id: "demo-owner-document-review",
    title: "Supporting document review",
    simpleExplanation:
      "Attach a supporting document to a checklist item and track its review.",
    whyItApplies:
      "Sample workflow only. This is not a legal requirement or legal guidance.",
    ownerActions: [
      "Add a sample document.",
      "Submit its details for review.",
    ],
    evidence: [
      {
        id: "demo-owner-document-review-evidence",
        description: "Sample document for the review workflow",
        required: true,
      },
    ],
    category: "Sample workflow",
    status: "DEMONSTRATION",
    sourceId: "",
    sourceTitle: "",
    sourceAuthority: "",
    sourceSection: "",
    verifiedAt: "",
    applicableBusinessTypes: [],
    requiresReview: true,
    isDemonstration: true,
  },
  {
    id: "demo-owner-preparation-review",
    title: "Preparation status tracking",
    simpleExplanation:
      "Record preparation notes and track progress in your Action Plan.",
    whyItApplies:
      "Sample workflow only. This is not matched to your business or a legal duty.",
    ownerActions: [
      "Review the preparation steps.",
      "Update progress in the Action Plan.",
    ],
    evidence: [],
    category: "Sample workflow",
    status: "DEMONSTRATION",
    sourceId: "",
    sourceTitle: "",
    sourceAuthority: "",
    sourceSection: "",
    verifiedAt: "",
    applicableBusinessTypes: [],
    requiresReview: false,
    isDemonstration: true,
  },
];
