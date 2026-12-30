// What the Dashboard shows, worked out from the questionnaire answers with fixed rules.
// Numbers that belong to other modules (costs, task progress) stay empty until those
// modules exist and share their data.
import { QUESTIONS, answerLabel, type Answers } from "./questions";
import { summarise, type Module } from "./summary";

export type Task = {
  module: Module;
  title: string;
  detail: string;
  action: string;
  href: string;
};

export type Stat = { label: string; value: string; detail: string };

export type PlanArea = { module: Module; description: string; href: string };

export type DashboardData = {
  profileLine: string[]; // e.g. ["Physical products", "Make them myself", ...]
  stats: Stat[];
  tasks: Task[];
  plan: PlanArea[];
};

// Routes the other team members are building.
export const MODULE_HREF: Record<Module, string> = {
  Money: "/financial-modelling/pricing-sales-assumptions",
  Marketing: "/marketing",
  Organization: "/organization",
  Legal: "/legal",
};

const MODULE_DESCRIPTION: Record<Module, string> = {
  Money: "Costs, pricing, and break-even",
  Marketing: "Customers, channels, and budget",
  Organization: "People, roles, and responsibilities",
  Legal: "Structure and registration",
};

const one = (answers: Answers, id: string) => (typeof answers[id] === "string" ? (answers[id] as string) : "");

function costsTask(type: string, branch: string): Task {
  const href = MODULE_HREF.Money;
  if (type === "physical" && branch === "make")
    return { module: "Money", title: "Add your material costs", detail: "Money · List what your materials cost", action: "Add costs", href };
  if (type === "physical" && branch === "resell")
    return { module: "Money", title: "Add your stock costs", detail: "Money · List what you pay suppliers", action: "Add costs", href };
  if (type === "physical")
    return { module: "Money", title: "Add your supplier prices", detail: "Money · List what each order costs you", action: "Add costs", href };
  if (type === "food")
    return { module: "Money", title: "Add your ingredient costs", detail: "Money · List what each dish costs to make", action: "Add costs", href };
  return { module: "Money", title: "Add your running costs", detail: "Money · List tools, rent, and other monthly costs", action: "Add costs", href };
}

function priceTask(type: string, branch: string): Task {
  const href = MODULE_HREF.Money;
  if (type === "services" && branch === "hourly")
    return { module: "Money", title: "Set your hourly rate", detail: "Money · Work out what to charge per hour", action: "Set rate", href };
  if ((type === "services" || type === "digital") && branch === "subscription")
    return { module: "Money", title: "Set your subscription price", detail: "Money · Work out what to charge each month", action: "Set price", href };
  if (type === "food")
    return { module: "Money", title: "Price your menu", detail: "Money · Work out what to charge per dish", action: "Set prices", href };
  return { module: "Money", title: "Set your product price", detail: "Money · Work out what to charge per product", action: "Set price", href };
}

function legalTask(structure: string): Task {
  const href = MODULE_HREF.Legal;
  if (!structure || structure === "unsure")
    return { module: "Legal", title: "Choose your business structure", detail: "Legal · Compare the options before registering", action: "Review", href };
  const name = QUESTIONS.legal.choices.find((c) => c.value === structure)?.title.toLowerCase() ?? "business";
  return { module: "Legal", title: `Register your ${name}`, detail: "Legal · See what you need to register", action: "Start", href };
}

function organizationTask(team: string): Task {
  const href = MODULE_HREF.Organization;
  if (team === "solo")
    return { module: "Organization", title: "Plan who handles marketing", detail: "Organization · Decide what you'll handle yourself", action: "Plan", href };
  return { module: "Organization", title: "Assign roles to your team", detail: "Organization · Give each responsibility an owner", action: "Assign", href };
}

function marketingTask(channel: string): Task {
  const href = MODULE_HREF.Marketing;
  if (channel === "online")
    return { module: "Marketing", title: "Choose your online channels", detail: "Marketing · Pick where customers will find you", action: "Choose", href };
  return { module: "Marketing", title: "Add your marketing budget", detail: "Marketing · Plan how much you can spend", action: "Add budget", href };
}

const BRANCH_QUESTION: Record<string, string> = {
  physical: "physicalSource",
  services: "serviceCharge",
  food: "foodService",
  digital: "digitalRevenue",
};

export function buildDashboard(answers: Answers): DashboardData {
  const sell = one(answers, "sell");
  const type = sell === "mix" ? one(answers, "mainSource") : sell;
  const branchId = BRANCH_QUESTION[type];
  const branch = branchId ? one(answers, branchId) : "";
  const team = one(answers, "team");

  // "Physical products · Make them myself · Individuals · Online and in person · Home-based"
  const profileLine = [sell === "mix" ? "mainSource" : "sell", branchId, "customers", "channel", "premises"]
    .filter(Boolean)
    .map((id) => answerLabel(QUESTIONS[id], answers))
    .filter(Boolean);

  // Tasks follow the Result page's focus order (their worries first).
  const { focus } = summarise(answers);
  const tasksByModule: Record<Module, Task[]> = {
    Money: [costsTask(type, branch), priceTask(type, branch)],
    Marketing: [marketingTask(one(answers, "channel"))],
    Organization: [organizationTask(team)],
    Legal: [legalTask(one(answers, "legal"))],
  };
  const tasks = focus.flatMap((m) => tasksByModule[m]);

  const stats: Stat[] = [
    { label: "Plan progress", value: "0%", detail: `0 of ${tasks.length} starter tasks done` },
    { label: "Monthly costs", value: "Not added yet", detail: "Add your costs in Money" },
    { label: "Break-even", value: "Needs your price", detail: "Add costs and a price to see it" },
    team === "solo"
      ? { label: "Ownership gaps", value: "Just you", detail: "Roles you cover yourself for now" }
      : { label: "Ownership gaps", value: "To assign", detail: "Give each role an owner in Organization" },
  ];

  const plan = focus.map((m) => ({ module: m, description: MODULE_DESCRIPTION[m], href: MODULE_HREF[m] }));

  return { profileLine, stats, tasks, plan };
}
