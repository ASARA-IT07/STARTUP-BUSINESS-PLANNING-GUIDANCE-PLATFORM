export interface GuideFacts {
  businessKnown: boolean;
  completed: number;
  evidence: number;
  actions: number;
  reminders: number;
  questions: number;
}

export interface GuideStep {
  title: string;
  detail: string;
  href: string;
  done: boolean;
}

// The order an owner works through Legal. Each step is ticked from what they have
// really saved, never by opening a page.
export const guideSteps = (facts: GuideFacts): GuideStep[] => [
  {
    title: "Tell us about your business",
    detail: "Your answers decide which requirements apply to you.",
    href: "/questions",
    done: facts.businessKnown,
  },
  {
    title: "Ask the legal assistant a question",
    detail: "It answers from published sources and shows where it read it.",
    href: "/legal/assistant",
    done: facts.questions > 0,
  },
  {
    title: "Add your first evidence",
    detail: "Keep the files that show how you meet a requirement.",
    href: "/legal/evidence/new",
    done: facts.evidence > 0,
  },
  {
    title: "Plan an action",
    detail: "Write down what to do next, and by when.",
    href: "/legal/action-plan",
    done: facts.actions > 0,
  },
  {
    title: "Set a reminder",
    detail: "Get a notice here before something is due.",
    href: "/legal/deadlines",
    done: facts.reminders > 0,
  },
  {
    title: "Complete a requirement",
    detail: "Open your checklist, read one and confirm it when it is done.",
    href: "/legal/checklist",
    done: facts.completed > 0,
  },
];
