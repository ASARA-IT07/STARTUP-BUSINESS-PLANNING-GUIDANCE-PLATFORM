// Turns text into numbers, so that similar meanings can be found.
export abstract class Embedder {
  // null when there is no model: search then matches words only.
  abstract readonly model: string | null;
  // How alike (0 to 1) a passage must be to count.
  abstract readonly minSimilarity: number;
  abstract embed(
    texts: string[],
    kind: "question" | "passage",
  ): Promise<number[][]>;
}

export class NoEmbedder extends Embedder {
  readonly model = null;
  readonly minSimilarity = 1;

  embed(): Promise<number[][]> {
    return Promise.reject(new Error("No embedding model is set."));
  }
}
