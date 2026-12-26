// Greetings and thanks, answered by plain rules: no search and no AI. The same
// rules are in the frontend's features/assistant/small-talk.ts for mock mode.

export type Intent =
  "bye" | "thanks" | "howAreYou" | "timeOfDay" | "hello" | "ack";

const PHRASES: Record<Intent, string[]> = {
  bye: ["good night", "see you", "see ya", "goodbye", "bye"],
  thanks: ["thank you", "appreciate it", "thanks", "thx", "ty"],
  howAreYou: ["how are you", "how are u", "how r u", "how r you"],
  timeOfDay: ["good morning", "good afternoon", "good evening"],
  hello: ["hello", "hi", "hey", "hiya", "ayubowan", "vanakkam"],
  ack: ["ok", "okay", "cool", "great", "nice", "awesome", "got it", "alright"],
};
// The first that appears wins: "thanks, bye" is a goodbye.
const ORDER: Intent[] = [
  "bye",
  "thanks",
  "howAreYou",
  "timeOfDay",
  "hello",
  "ack",
];
// Words that may come along without making it a question.
const FILLERS = new Set(
  "there nova so much very a lot again all everyone team for the your help that then and oh my friend today now too to you".split(
    " ",
  ),
);
const MAX_WORDS = 6;

const KNOWN = [
  ...new Set([
    ...Object.values(PHRASES).flatMap((list) =>
      list.flatMap((p) => p.split(" ")),
    ),
    ...FILLERS,
  ]),
];
const squeeze = (word: string) => word.replace(/(.)\1+/gu, "$1");

// "hiii" and "byee" are read as "hi" and "bye"; "god" is not "good".
function plainWord(word: string) {
  if (KNOWN.includes(word) || !/(.)\1/u.test(word)) return word;
  return (
    KNOWN.find((k) => squeeze(k) === squeeze(word) && word.length > k.length) ??
    word
  );
}

// null unless the whole message is small talk.
export function intentOf(message: string): Intent | null {
  const words = message
    .toLowerCase()
    .replace(/['’]/g, "")
    // Punctuation and emoji become spaces.
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map(plainWord);
  if (!words.length || words.length > MAX_WORDS) return null;

  const found = new Set<Intent>();
  for (let i = 0; i < words.length;) {
    let used = 0;
    // The longest phrase that starts here.
    for (const intent of ORDER) {
      for (const phrase of PHRASES[intent]) {
        const parts = phrase.split(" ");
        if (
          parts.length > used &&
          parts.every((part, j) => words[i + j] === part)
        ) {
          used = parts.length;
          found.add(intent);
        }
      }
    }
    if (!used && !FILLERS.has(words[i])) return null;
    i += used || 1;
  }
  return ORDER.find((intent) => found.has(intent)) ?? null;
}

export function greetingFor(hour: number) {
  if (hour < 12) return "Good morning";
  return hour < 17 ? "Good afternoon" : "Good evening";
}

export interface SmallTalkContext {
  businessName?: string;
  // The hour on the user's clock, 0 to 23.
  localHour?: number;
  // Chooses among the replies; tests fix it.
  random?: () => number;
}

export function smallTalk(
  message: string,
  { businessName, localHour, random = Math.random }: SmallTalkContext = {},
): string | null {
  const intent = intentOf(message);
  if (!intent) return null;
  const list = businessName
    ? `${businessName}'s legal checklist`
    : "your legal checklist";
  const said = /(morning|afternoon|evening)/i.exec(message)?.[1].toLowerCase();
  // The greeting said, unless the user's clock says otherwise.
  const greeting =
    localHour === undefined ? `Good ${said ?? "day"}` : greetingFor(localHour);

  const replies: Record<Intent, string[]> = {
    hello: [
      `Hi! How can I help with ${list} today?`,
      `Hello! What would you like to check on ${list}?`,
      `Hey there! Ask me anything about ${list}.`,
    ],
    timeOfDay: [
      `${greeting}! How can I help with ${list} today?`,
      `${greeting}! What would you like to check on ${list}?`,
    ],
    thanks: [
      "You're welcome! Anything else I can help with?",
      "Happy to help. Is there anything else?",
    ],
    howAreYou: [
      "I'm doing well, thanks for asking. What would you like to check today?",
      `All good, thank you. Shall we look at ${list}?`,
    ],
    bye: [
      "Goodbye! Your conversation is saved here when you need it.",
      "Bye for now. This conversation is saved for later.",
    ],
    ack: [
      "Great. Ask me whenever you have another question.",
      "Sure thing. What would you like to look at next?",
    ],
  };
  const options = replies[intent];
  return options[Math.floor(random() * options.length)];
}
