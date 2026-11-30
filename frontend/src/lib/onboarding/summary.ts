// Turns questionnaire answers into a short business profile.
// Fixed rules, no AI: the same answers always give the same result.
// Used by the Result page now, and the Dashboard later.
import type { Answers } from "./questions";

export type SummaryCard = { label: string; value: string; detail: string };

export type Module = "Money" | "Marketing" | "Organization" | "Legal";

export type BusinessSummary = {
  cards: SummaryCard[];
  focus: Module[]; // most urgent first
};

const one = (answers: Answers, id: string) => (typeof answers[id] === "string" ? (answers[id] as string) : "");

// Which Question 3 screen belongs to each business type.
const BRANCH_QUESTION: Record<string, string> = {
  physical: "physicalSource",
  services: "serviceCharge",
  food: "foodService",
  digital: "digitalRevenue",
};

const TYPE_TITLE: Record<string, string> = {
  physical: "Physical products",
  services: "Services",
  digital: "Digital product or software",
  food: "Food and beverage",
};

const TYPE_DETAIL: Record<string, string> = {
  resell: "You buy from suppliers and resell",
  make: "You make them yourself",
  dropship: "A supplier ships to your customers",
  hourly: "You sell your time or expertise",
  subscription: "You sell your time or expertise",
  commission: "You sell your time or expertise",
  dinein: "Customers eat at your place",
  takeaway: "Takeaway and delivery",
  catering: "Food for events and large orders",
};

const EARN: Record<string, [string, string]> = {
  "services:hourly": ["Hourly fees", "Customers pay for your time"],
  "services:subscription": ["Subscriptions", "A regular weekly or monthly fee"],
  "services:commission": ["Commission", "A share of each sale or deal"],
  "digital:subscription": ["Subscriptions", "Customers pay every month or year"],
  "digital:onetime": ["One-time sales", "Customers pay once"],
  "digital:ads": ["Advertising", "Free for users, paid for by ads"],
};

const CUSTOMERS: Record<string, [string, string]> = {
  individuals: ["Individuals", "People buying for themselves"],
  businesses: ["Businesses", "Other companies and organisations"],
  both: ["Individuals and businesses", "You sell to both"],
};

const CHANNEL: Record<string, string> = {
  inperson: "In person",
  online: "Online only",
  both: "Online and in person",
};

const PREMISES: Record<string, string> = {
  own: "From your own premises",
  rented: "From rented premises",
  home: "Run from home",
};

const WORRY_TO_MODULE: Record<string, Module> = {
  pricing: "Money",
  costs: "Money",
  marketing: "Marketing",
  staffing: "Organization",
  legal: "Legal",
};

const ALL_MODULES: Module[] = ["Money", "Marketing", "Organization", "Legal"];

export function summarise(answers: Answers): BusinessSummary {
  const sell = one(answers, "sell");
  const isMix = sell === "mix";
  const type = isMix ? one(answers, "mainSource") : sell;

  // The Question 3 answer for this business type.
  const branchAnswer = BRANCH_QUESTION[type] ? one(answers, BRANCH_QUESTION[type]) : "";

  const typeCard: SummaryCard = {
    label: "Business type",
    value: isMix ? `Mostly ${TYPE_TITLE[type]?.toLowerCase() ?? "a mix"}` : (TYPE_TITLE[type] ?? "Not set"),
    detail:
      type === "digital" ? "Apps, courses, or online tools" : (TYPE_DETAIL[branchAnswer] ?? "You sell a mix of things"),
  };

  const [earnValue, earnDetail] =
    EARN[`${type}:${branchAnswer}`] ??
    (type === "food" ? ["Food sales", "Customers pay per order"] : ["Product sales", "Customers pay per item"]);

  const [customersValue, customersDetail] = CUSTOMERS[one(answers, "customers")] ?? ["Not set", ""];

  const cards: SummaryCard[] = [
    typeCard,
    { label: "How you earn", value: earnValue, detail: earnDetail },
    { label: "Customers", value: customersValue, detail: customersDetail },
    {
      label: "Where you sell",
      value: CHANNEL[one(answers, "channel")] ?? "Not set",
      detail: PREMISES[one(answers, "premises")] ?? "",
    },
  ];

  // Modules linked to their worries come first; the rest keep the usual order.
  const worries = Array.isArray(answers.worries) ? answers.worries : [];
  const urgent = worries.map((w) => WORRY_TO_MODULE[w]).filter(Boolean);
  const focus = [...new Set<Module>([...urgent, ...ALL_MODULES])];

  return { cards, focus };
}
