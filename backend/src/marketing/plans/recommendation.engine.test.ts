import { describe, expect, it } from "vitest";
import {
  generateRecommendedChannels,
  resolveBudgetBand,
} from "./recommendation.engine.js";

describe("Rule-based Marketing Channel Recommendation Engine", () => {
  it("maps monthly budgets to the correct budget band", () => {
    expect(resolveBudgetBand(10_000)).toBe("Low");
    expect(resolveBudgetBand(24_999)).toBe("Low");
    expect(resolveBudgetBand(25_000)).toBe("Medium");
    expect(resolveBudgetBand(55_000)).toBe("Medium");
    expect(resolveBudgetBand(99_999)).toBe("Medium");
    expect(resolveBudgetBand(100_000)).toBe("High");
  });

  it("allocates 100% of Low budget across Starter channels", () => {
    const channels = generateRecommendedChannels(20_000, ["Facebook", "WhatsApp"]);
    expect(channels).toHaveLength(4);
    expect(channels.map((c) => c.channelKey).slice(0, 2)).toEqual([
      "Facebook",
      "WhatsApp",
    ]);
    const total = channels.reduce((sum, c) => sum + c.allocatedAmount, 0);
    expect(total).toBe(20_000);
  });

  it("prioritizes founder-selected platforms in Medium budget band", () => {
    const channels = generateRecommendedChannels(55_000, ["Google Search", "Instagram"]);
    expect(channels[0].channelKey).toBe("Instagram");
    expect(channels[1].channelKey).toBe("Google Search");
    const total = channels.reduce((sum, c) => sum + c.allocatedAmount, 0);
    expect(total).toBe(55_000);
  });

  it("includes TikTok for High budget band (>= LKR 100,000)", () => {
    const channels = generateRecommendedChannels(120_000, ["TikTok"]);
    expect(channels.some((c) => c.channelKey === "TikTok")).toBe(true);
    expect(channels[0].channelKey).toBe("TikTok");
    const total = channels.reduce((sum, c) => sum + c.allocatedAmount, 0);
    expect(total).toBe(120_000);
  });
});
