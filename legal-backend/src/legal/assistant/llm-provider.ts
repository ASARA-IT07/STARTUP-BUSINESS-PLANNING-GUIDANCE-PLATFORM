import { Injectable } from "@nestjs/common";
import type { Passage } from "./retrieval.js";

// What writes an answer from the passages it is given, and only those. It cites
// them as [1], [2]. Gemini and OpenAI will sit behind this (B8b). It is never
// given the business's name, records or evidence.
export abstract class LlmProvider {
  abstract readonly name: string;
  abstract answer(question: string, passages: Passage[]): AsyncIterable<string>;
}

// The stand-in: no AI and no network. It quotes the passages word by word.
@Injectable()
export class DemoProvider extends LlmProvider {
  readonly name = "demo";

  async *answer(_question: string, passages: Passage[]) {
    const text = [
      "The published sources say:",
      ...passages.map((p, i) => `${p.heading}: ${p.text} [${i + 1}]`),
    ].join("\n\n");
    for (const word of text.split(/(?<= )/)) yield await Promise.resolve(word);
  }
}
