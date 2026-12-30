import type { ServiceProvider } from "@/types/marketing";

const NEED_KEYWORDS: Record<string, string[]> = {
  "High product prices": ["pricing", "price", "promotion", "campaign", "paid", "sales", "discount"],
  "Lack of time": ["automation", "schedule", "management", "calendar", "workflow", "content"],
  "Limited availability": ["availability", "inventory", "retail", "catalog", "store", "e-commerce", "distribution"],
  "Delivery delays": ["delivery", "logistics", "fulfillment", "order", "e-commerce", "supply"],
  "Poor service": ["customer support", "customer service", "customer journey", "feedback", "review", "communication", "retention"],
};

const PLATFORM_KEYWORDS: Record<string, string[]> = {
  Facebook: ["facebook", "social", "community", "meta"],
  Instagram: ["instagram", "social", "visual", "photo", "content"],
  TikTok: ["tiktok", "short-form", "video", "social"],
  YouTube: ["youtube", "video", "content"],
  "Google Search": ["google ads", "paid search", "search engine", "seo", "search"],
  WhatsApp: ["whatsapp", "messaging", "community", "customer communication"],
};

const WESTERN_PROVINCE_PLACES = [
  "colombo",
  "nugegoda",
  "rajagiriya",
  "dehiwala",
  "moratuwa",
  "gampaha",
  "negombo",
  "kalutara",
];

function providerText(provider: ServiceProvider) {
  return [
    provider.name,
    provider.tagline,
    provider.about,
    ...provider.services.flatMap((service) => [service.title, service.description]),
  ]
    .join(" ")
    .toLowerCase();
}

function keywordMatchCount(text: string, keywords: string[]) {
  return keywords.reduce((count, keyword) => count + (text.includes(keyword) ? 1 : 0), 0);
}

function locationScore(providerLocation: string, targetLocation: string) {
  const place = providerLocation.toLowerCase();
  const target = targetLocation.toLowerCase();
  if (!target) return 0;

  if (target.includes("colombo district")) {
    return WESTERN_PROVINCE_PLACES.slice(0, 5).some((name) => place.includes(name)) ? 8 : -2;
  }
  if (target.includes("western province")) {
    return WESTERN_PROVINCE_PLACES.some((name) => place.includes(name)) ? 6 : -1;
  }
  if (target.includes("sri lanka")) {
    return place.includes("sri lanka") ? 2 : -2;
  }
  if (target.includes("island-wide urban")) {
    return WESTERN_PROVINCE_PLACES.some((name) => place.includes(name)) ? 3 : 1;
  }
  if (target.includes("global") || target.includes("export")) {
    return /global|export|international|overseas|cross-border/i.test(place) ? 6 : 0;
  }
  return place.includes(target) ? 8 : 0;
}

export function recommendServiceProviders(
  providers: ServiceProvider[],
  onboarding: { location: string; selectedProblems: string[]; selectedPlatforms: string[] },
  limit = 4
) {
  return providers
    .map((provider) => {
      const text = providerText(provider);
      const needsScore = onboarding.selectedProblems.reduce((score, problem) => {
        const keywords = NEED_KEYWORDS[problem] ?? [];
        return score + Math.min(2, keywordMatchCount(text, keywords)) * 3;
      }, 0);
      const platformScore = onboarding.selectedPlatforms.reduce((score, platform) => {
        const keywords = PLATFORM_KEYWORDS[platform] ?? [];
        return score + Math.min(1, keywordMatchCount(text, keywords)) * 2;
      }, 0);

      return {
        provider,
        score:
          locationScore(provider.contacts.location, onboarding.location) +
          needsScore +
          platformScore,
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score || a.provider.name.localeCompare(b.provider.name)
    )
    .slice(0, limit)
    .map(({ provider }) => provider);
}
