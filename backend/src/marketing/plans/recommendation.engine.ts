import { MarketingBudgetBand, MarketingChannelCategory } from "../../generated/prisma/enums.js";

export interface RecommendedChannelSpec {
  channelKey: string;
  name: string;
  category: MarketingChannelCategory;
  description: string;
  sharePercent: number;
  allocatedAmount: number;
  isRecommended: boolean;
}

const CHANNEL_CATALOG: Record<
  string,
  {
    name: string;
    category: MarketingChannelCategory;
    description: string;
    shares: Record<MarketingBudgetBand, number>;
  }
> = {
  Facebook: {
    name: "Facebook",
    category: "paid",
    description: "Reach local customers with useful posts and focused offers.",
    shares: { Low: 30, Medium: 28, High: 22 },
  },
  Instagram: {
    name: "Instagram",
    category: "brand",
    description: "Showcase products through visual posts, Stories and Reels.",
    shares: { Low: 25, Medium: 24, High: 20 },
  },
  WhatsApp: {
    name: "WhatsApp Business",
    category: "retention",
    description: "Answer enquiries, share offers and follow up directly.",
    shares: { Low: 15, Medium: 16, High: 12 },
  },
  "Google Search": {
    name: "Google Search",
    category: "paid",
    description:
      "Connect with customers searching for your products and services.",
    shares: { Low: 30, Medium: 32, High: 34 },
  },
  TikTok: {
    name: "TikTok",
    category: "organic",
    description: "Short-form video discovery for high-reach organic & paid clips.",
    shares: { Low: 0, Medium: 0, High: 24 },
  },
  YouTube: {
    name: "YouTube",
    category: "brand",
    description: "Demonstrations and helpful video content.",
    shares: { Low: 0, Medium: 0, High: 24 },
  },
};

const BAND_CHANNELS: Record<MarketingBudgetBand, string[]> = {
  Low: ["Facebook", "Instagram", "WhatsApp", "Google Search"],
  Medium: ["Facebook", "Instagram", "Google Search", "WhatsApp"],
  High: ["Google Search", "Facebook", "Instagram", "TikTok"],
};

export function resolveBudgetBand(monthlyBudget: number): MarketingBudgetBand {
  if (monthlyBudget >= 100_000) return "High";
  if (monthlyBudget >= 25_000) return "Medium";
  return "Low";
}

export function generateRecommendedChannels(
  monthlyBudget: number,
  preferredPlatforms: string[],
  explicitBand?: MarketingBudgetBand
): RecommendedChannelSpec[] {
  const band = explicitBand ?? resolveBudgetBand(monthlyBudget);
  const baseKeys = [...BAND_CHANNELS[band]];
  const preferredSet = new Set(preferredPlatforms);

  // Prioritize founder's selected platforms first
  baseKeys.sort((a, b) => Number(preferredSet.has(b)) - Number(preferredSet.has(a)));

  const totalBudget = Math.max(0, Math.floor(monthlyBudget));
  let distributed = 0;

  return baseKeys.map((channelKey, index) => {
    const meta = CHANNEL_CATALOG[channelKey];
    const sharePercent = meta.shares[band];
    const allocatedAmount =
      index === baseKeys.length - 1
        ? Math.max(0, totalBudget - distributed)
        : Math.round((totalBudget * sharePercent) / 100);
    distributed += allocatedAmount;

    return {
      channelKey,
      name: meta.name,
      category: meta.category,
      description: meta.description,
      sharePercent,
      allocatedAmount,
      isRecommended: true,
    };
  });
}
