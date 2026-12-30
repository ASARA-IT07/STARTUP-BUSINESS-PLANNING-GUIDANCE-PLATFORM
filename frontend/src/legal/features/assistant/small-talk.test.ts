import { describe, expect, it } from "vitest";
import { intentOf, smallTalk } from "@/legal/features/assistant/small-talk";

const first = () => 0;

describe("small talk", () => {
  it.each([
    ["hi", "hello"],
    ["hello", "hello"],
    ["hey", "hello"],
    ["hiya", "hello"],
    ["ayubowan", "hello"],
    ["vanakkam", "hello"],
    ["Good morning!", "timeOfDay"],
    ["good afternoon", "timeOfDay"],
    ["good evening", "timeOfDay"],
    ["thanks", "thanks"],
    ["thank you so much", "thanks"],
    ["thx", "thanks"],
    ["ty", "thanks"],
    ["appreciate it", "thanks"],
    ["how are you?", "howAreYou"],
    ["hi, how are you", "howAreYou"],
    ["bye", "bye"],
    ["goodbye", "bye"],
    ["see you", "bye"],
    ["good night", "bye"],
    ["thanks, bye!", "bye"],
    ["ok", "ack"],
    ["cool", "ack"],
    ["great", "ack"],
    ["HIII!!! 👋", "hello"],
    ["Heyyy...", "hello"],
    ["byeee 😊", "bye"],
    ["Thank you!!!", "thanks"],
  ])("reads %s as %s", (message, intent) => {
    expect(intentOf(message)).toBe(intent);
  });

  it.each([
    "hi, what licence do I need?",
    "hi what licence do I need",
    "thanks, and the yearly return?",
    "good morning can I export",
    "how do I register",
    "ok what about tax",
    "god",
    "👍",
    "hi hi hi hi hi hi hi",
  ])("leaves %s for the search", (message) => {
    expect(intentOf(message)).toBeNull();
    expect(smallTalk(message)).toBeNull();
  });

  it("names the business and greets by the user's clock", () => {
    const at = (localHour: number) =>
      smallTalk("good morning", {
        businessName: "Demo Bakery",
        localHour,
        random: first,
      });
    expect(at(9)).toBe(
      "Good morning! How can I help with Demo Bakery's legal checklist today?",
    );
    expect(at(14)).toContain("Good afternoon!");
    expect(at(20)).toContain("Good evening!");
    expect(smallTalk("good evening", { random: first })).toContain(
      "Good evening! How can I help with your legal checklist",
    );
  });

  it("never calls a business compliant", () => {
    for (const message of ["hi", "thanks", "bye", "ok", "how are you"])
      for (const random of [0, 0.5, 0.99])
        expect(smallTalk(message, { random: () => random })).not.toMatch(
          /compliant|legally/i,
        );
  });
});
