// The onboarding questionnaire: every question, its choices, and the branching rules.
// Text matches the Figma question frames.

export type Choice = {
  value: string;
  title: string;
  sub: string;
  reviewLabel?: string; // clearer wording on Review when the title alone is vague ("Both")
};

export type Question = {
  id: string;
  number: number; // shown as "Question N out of 10"
  title: string;
  help: string;
  choices: Choice[];
  multi?: { max: number }; // only Q10 lets you pick more than one
};

export const TOTAL_QUESTIONS = 10;

const DEFAULT_HELP = "Pick the closest match. You can change this later.";

const SELL_CHOICES: Choice[] = [
  { value: "physical", title: "Physical products", sub: "Retail, wholesale, or things you make" },
  { value: "services", title: "Services", sub: "Your time or expertise" },
  { value: "digital", title: "Digital product or software", sub: "Apps, courses, online tools" },
  { value: "food", title: "Food and beverage", sub: "Restaurant, cafe, catering" },
];

export const QUESTIONS: Record<string, Question> = {
  journey: {
    id: "journey",
    number: 1,
    title: "Where are you in your journey?",
    help: "Pick the stage that fits best. You can change this later.",
    choices: [
      { value: "idea", title: "Just an idea", sub: "I haven't started yet" },
      { value: "planning", title: "Planning", sub: "I'm getting ready to launch" },
      { value: "running", title: "Already running", sub: "I have customers or sales" },
    ],
  },
  sell: {
    id: "sell",
    number: 2,
    title: "What will your business mainly sell?",
    help: DEFAULT_HELP,
    choices: [
      ...SELL_CHOICES,
      { value: "mix", title: "A mix of these", sub: "We will ask you to pick your main source" },
    ],
  },

  // Question 3 depends on the Question 2 answer.
  mainSource: {
    id: "mainSource",
    number: 3,
    title: "Pick your main revenue source",
    help: "You sell a mix. Which one brings in the most money?",
    choices: SELL_CHOICES,
  },
  physicalSource: {
    id: "physicalSource",
    number: 3,
    title: "How will you get your products?",
    help: DEFAULT_HELP,
    choices: [
      { value: "resell", title: "Resell", sub: "Buy from suppliers and sell on" },
      { value: "make", title: "Make them myself", sub: "Handmade or produced in-house" },
      { value: "dropship", title: "Dropship", sub: "A supplier ships straight to your customers" },
    ],
  },
  serviceCharge: {
    id: "serviceCharge",
    number: 3,
    title: "How will you charge for your services?",
    help: DEFAULT_HELP,
    choices: [
      { value: "hourly", title: "Hourly", sub: "Charge for the time you spend" },
      { value: "subscription", title: "Subscription", sub: "A regular weekly or monthly fee" },
      { value: "commission", title: "Commission", sub: "A percentage of each sale or deal" },
    ],
  },
  foodService: {
    id: "foodService",
    number: 3,
    title: "How will you serve customers?",
    help: DEFAULT_HELP,
    choices: [
      { value: "dinein", title: "Dine-in", sub: "Customers eat at your place" },
      { value: "takeaway", title: "Takeaway", sub: "Customers collect or order delivery" },
      { value: "catering", title: "Catering", sub: "Food for events and large orders" },
    ],
  },
  digitalRevenue: {
    id: "digitalRevenue",
    number: 3,
    title: "How will your product earn money?",
    help: DEFAULT_HELP,
    choices: [
      { value: "subscription", title: "Subscription", sub: "Customers pay every month or year" },
      { value: "onetime", title: "One-time purchase", sub: "Customers pay once" },
      { value: "ads", title: "Ads", sub: "Free to use, earns from advertising" },
    ],
  },

  customers: {
    id: "customers",
    number: 4,
    title: "Who are your customers?",
    help: DEFAULT_HELP,
    choices: [
      { value: "individuals", title: "Individuals", sub: "People buying for themselves" },
      { value: "businesses", title: "Businesses", sub: "Other companies and organisations" },
      { value: "both", title: "Both", sub: "Individuals and businesses", reviewLabel: "Individuals and businesses" },
    ],
  },
  channel: {
    id: "channel",
    number: 5,
    title: "Where will you sell?",
    help: DEFAULT_HELP,
    choices: [
      { value: "inperson", title: "In person", sub: "A shop, stall, or on-site" },
      { value: "online", title: "Online only", sub: "A website, app, or social media" },
      { value: "both", title: "Both", sub: "Online and in person", reviewLabel: "Online and in person" },
    ],
  },
  premises: {
    id: "premises",
    number: 6,
    title: "Where will you operate from?",
    help: DEFAULT_HELP,
    choices: [
      { value: "own", title: "Own premises", sub: "A place you own" },
      { value: "rented", title: "Rented premises", sub: "A shop, office, or space you rent" },
      { value: "home", title: "Home-based", sub: "You work from home" },
    ],
  },
  team: {
    id: "team",
    number: 7,
    title: "How big is your team at launch?",
    help: "Count everyone who will work in the business, including you.",
    choices: [
      { value: "solo", title: "Just me", sub: "I'm doing it alone" },
      { value: "small", title: "2 to 5 people", sub: "A small team" },
      { value: "large", title: "More than 5 people", sub: "A larger team from the start" },
    ],
  },
  legal: {
    id: "legal",
    number: 8,
    title: "What legal structure will you use?",
    help: "Not sure? Pick “Not sure yet” and we’ll help you decide.",
    choices: [
      { value: "sole", title: "Sole proprietorship", sub: "You own and run it alone" },
      { value: "partnership", title: "Partnership", sub: "Two or more owners share it" },
      { value: "company", title: "Company", sub: "A registered private limited company" },
      { value: "unsure", title: "Not sure yet", sub: "We’ll help you decide" },
    ],
  },
  budget: {
    id: "budget",
    number: 9,
    title: "How much do you have to get started?",
    help: "A rough range is fine. You can change this later.",
    choices: [
      { value: "under500k", title: "Under LKR 500,000", sub: "A small, low-cost start" },
      { value: "500k-2m", title: "LKR 500,000 to 2 million", sub: "A modest starting budget" },
      { value: "2m-10m", title: "LKR 2 million to 10 million", sub: "A larger starting budget" },
      { value: "over10m", title: "Over LKR 10 million", sub: "A major investment" },
      { value: "unsure", title: "Not sure yet", sub: "You can update this later" },
    ],
  },
  worries: {
    id: "worries",
    number: 10,
    title: "What worries you most right now?",
    help: "Pick up to 2.",
    multi: { max: 2 },
    choices: [
      { value: "pricing", title: "Pricing", sub: "Not sure what to charge" },
      { value: "costs", title: "Costs", sub: "Not sure what it will cost" },
      { value: "legal", title: "Registration and legal", sub: "Not sure what I must register" },
      { value: "marketing", title: "Marketing", sub: "Not sure how to find customers" },
      { value: "staffing", title: "Staffing", sub: "Not sure who I need" },
    ],
  },
};

export type Answers = Record<string, string | string[]>;

const BRANCH_FOR: Record<string, string> = {
  physical: "physicalSource",
  services: "serviceCharge",
  food: "foodService",
  digital: "digitalRevenue",
};

/** The Question 3 screens this user sees, based on what they sell. */
function branchSteps(answers: Answers): string[] {
  const sell = answers.sell;
  if (sell === "mix") {
    const main = answers.mainSource;
    return typeof main === "string" && BRANCH_FOR[main] ? ["mainSource", BRANCH_FOR[main]] : ["mainSource"];
  }
  return typeof sell === "string" && BRANCH_FOR[sell] ? [BRANCH_FOR[sell]] : [];
}

/** The ordered list of question ids this user will see. */
export function getSteps(answers: Answers): string[] {
  return [
    "journey",
    "sell",
    ...branchSteps(answers),
    "customers",
    "channel",
    "premises",
    "team",
    "legal",
    "budget",
    "worries",
  ];
}

/** True when a question has a usable answer. */
export function isAnswered(question: Question, answers: Answers): boolean {
  const value = answers[question.id];
  if (question.multi) return Array.isArray(value) && value.length > 0;
  return typeof value === "string" && question.choices.some((c) => c.value === value);
}

/** The choice titles for an answer, e.g. "Pricing, Costs". */
export function answerLabel(question: Question, answers: Answers): string {
  const value = answers[question.id];
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return values
    .map((v) => {
      const choice = question.choices.find((c) => c.value === v);
      return choice?.reviewLabel ?? choice?.title;
    })
    .filter(Boolean)
    .join(", ");
}
