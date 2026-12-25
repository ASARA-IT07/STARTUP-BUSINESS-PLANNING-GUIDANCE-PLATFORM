"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, ChevronRight, ShieldCheck, X } from "lucide-react";

type BudgetTier = "Starter" | "Growing" | "Expanded";
type ChannelId = "Facebook" | "Instagram" | "WhatsApp" | "Google Search" | "TikTok" | "YouTube";

type SetupStep = {
  title: string;
  introduction: string;
  actions: string[];
};

type ChannelProgress = {
  currentStep: number;
  checked: Record<number, string[]>;
  complete: boolean;
};

type ChannelAllocations = Record<ChannelId, number>;

type ChannelConfig = {
  id: ChannelId;
  mark: string;
  color: string;
  background: string;
  subtitle: string;
  recommendation: Record<BudgetTier, string>;
  share: Record<BudgetTier, number>;
  setup: (tier: BudgetTier) => SetupStep[];
};

const STORAGE_KEY = "asara-marketing-channel-setup-v1";
const CHANNEL_MIX_STORAGE_KEY = "asara-marketing-channel-mix-v1";
const ALLOCATIONS_STORAGE_KEY = "asara-marketing-channel-allocations-v1";
const ALLOCATED_BUDGET_STORAGE_KEY = "asara-marketing-allocated-budget-v1";
const ALLOCATION_CHANGE_EVENT = "asara-marketing-allocation-change";
const EMPTY_PROGRESS: ChannelProgress = { currentStep: 0, checked: {}, complete: false };
const EMPTY_ALLOCATIONS: ChannelAllocations = {
  Facebook: 0,
  Instagram: 0,
  WhatsApp: 0,
  "Google Search": 0,
  TikTok: 0,
  YouTube: 0,
};

const CHANNELS: Record<ChannelId, ChannelConfig> = {
  Facebook: {
    id: "Facebook",
    mark: "f",
    color: "#1877F2",
    background: "#EAF2FF",
    subtitle: "Reach local customers with useful posts and focused offers.",
    recommendation: {
      Starter: "Start with a complete business Page and useful organic posts; only boost a strong offer with a small cap.",
      Growing: "Build local reach with regular posts and tightly targeted promotions that invite messages.",
      Expanded: "Use audience and offer tests to grow local reach, then retarget people who showed interest.",
    },
    share: { Starter: 30, Growing: 28, Expanded: 22 },
    setup: () => [
      {
        title: "Create your business Page",
        introduction: "Start from your personal Facebook account, then create a separate Page for the business. Keep account access secure and owned by the business.",
        actions: ["Create a Page using the business’s real public name.", "Choose the closest business category and add the service area.", "Give a second trusted person appropriate access and turn on two-factor authentication."],
      },
      {
        title: "Complete the Page profile",
        introduction: "Make it easy for a first-time visitor to recognize the business and understand what to do next.",
        actions: ["Add a clear profile image and a cover image that fits the business.", "Write a short description of what you offer and who you serve.", "Add current contact details, opening hours, location or service area, and website if available."],
      },
      {
        title: "Set up messages and trust details",
        introduction: "Prepare the Page to handle enquiries before inviting customers to contact you.",
        actions: ["Choose a primary action button such as Message, Call, or Get Quote.", "Check that Page messaging and notifications reach the person who will reply.", "Add accurate service details, policies, and a few genuine customer reviews when available."],
      },
      {
        title: "Publish and promote your first offer",
        introduction: "Launch with a useful post before spending on promotion. Keep any paid test inside your monthly budget.",
        actions: ["Publish one clear offer with a real photo and a single next step.", "Confirm the destination and contact method work on a phone.", "If boosting, choose your service area, a small total spend cap, and an end date before publishing."],
      },
    ],
  },
  Instagram: {
    id: "Instagram",
    mark: "◎",
    color: "#C13584",
    background: "#FFF0F7",
    subtitle: "Showcase products through visual posts, Stories and Reels.",
    recommendation: {
      Starter: "Use a professional profile and consistent product or service photos; keep paid promotion optional.",
      Growing: "Build recognition with Reels, Stories, and a repeatable posting rhythm for your selected audience.",
      Expanded: "Test short-form creative and retarget engaged viewers with a clear, measurable offer.",
    },
    share: { Starter: 25, Growing: 24, Expanded: 20 },
    setup: () => [
      {
        title: "Create or prepare the account",
        introduction: "Use a business-controlled email or phone number and choose an account name customers can find and remember.",
        actions: ["Create a dedicated account or confirm the existing account belongs to the business.", "Switch to a professional Business account in Instagram settings.", "Choose a business category and enable two-factor authentication."],
      },
      {
        title: "Build a complete profile",
        introduction: "Your profile should answer what you sell, where you serve customers, and how to contact you.",
        actions: ["Add a recognizable profile image and a short, searchable business name.", "Write a concise bio with your location or service area and one clear call to action.", "Add working contact buttons and a website or ordering link if available."],
      },
      {
        title: "Prepare useful content",
        introduction: "Start with real content that explains the value of the business instead of posting only promotions.",
        actions: ["Prepare one product or service introduction and one practical customer tip.", "Prepare one answer to a common question or objection.", "Check that photos and videos are clear, permission-safe, and readable on a phone."],
      },
      {
        title: "Connect and launch",
        introduction: "Connect the profile to your business tools if you use them, then test the customer journey before promotion.",
        actions: ["Connect the Instagram account to the correct Facebook Page or business workspace if applicable.", "Publish an introduction post and add a Story highlight for key information.", "If promoting, select one audience area, one goal, and a spend limit that fits your budget band."],
      },
    ],
  },
  WhatsApp: {
    id: "WhatsApp",
    mark: "◉",
    color: "#168B5B",
    background: "#EAF7EF",
    subtitle: "Answer enquiries, share offers and follow up directly.",
    recommendation: {
      Starter: "Use WhatsApp Business tools for customer conversations; most of the value comes from setup and prompt replies, not ad spend.",
      Growing: "Make messaging the easy next step from posts, offers, and your business profile.",
      Expanded: "Use organized message handling and approved opt-in follow-up to convert interest into repeat customers.",
    },
    share: { Starter: 15, Growing: 16, Expanded: 12 },
    setup: () => [
      {
        title: "Choose the business number",
        introduction: "Decide which number customers should use. If you migrate a number already used in the personal app, check the current transfer options first.",
        actions: ["Choose a number the business can reliably keep and answer.", "Install the official WhatsApp Business app and verify the number.", "Store recovery details securely and restrict access to trusted staff."],
      },
      {
        title: "Create the business profile",
        introduction: "Give customers accurate information before they start a chat.",
        actions: ["Add the public business name, category, profile image, and a short description.", "Set current opening hours, address or service area, email, and website.", "Add a catalogue entry for each key product or service, with current details."],
      },
      {
        title: "Prepare fast, consistent replies",
        introduction: "Set up simple tools so enquiries receive a helpful response even during busy periods.",
        actions: ["Write a friendly greeting and an away message with realistic response hours.", "Create quick replies for common questions such as price, availability, and delivery.", "Use labels to separate new enquiries, follow-ups, orders, and completed requests."],
      },
      {
        title: "Connect it to your marketing",
        introduction: "Make the contact route easy to find and agree who will handle incoming messages.",
        actions: ["Create a click-to-chat link or QR code and test it from another phone.", "Add the link to your Facebook Page, Instagram profile, and customer materials.", "Ask staff to reply promptly and message customers only with appropriate consent."],
      },
    ],
  },
  "Google Search": {
    id: "Google Search",
    mark: "G",
    color: "#4285F4",
    background: "#EEF4FF",
    subtitle: "Connect with customers searching for your products and services.",
    recommendation: {
      Starter: "Begin with accurate local search presence and a verified Business Profile; avoid paid ads until the customer journey is ready.",
      Growing: "Capture high-intent local searches with a small, tightly scoped Search campaign and a working contact destination.",
      Expanded: "Organize campaigns around profitable services and locations, and review search terms and conversions regularly.",
    },
    share: { Starter: 30, Growing: 32, Expanded: 34 },
    setup: (tier) => tier === "Starter" ? [
      {
        title: "Create your local business profile",
        introduction: "For a Starter budget, establish trustworthy organic local visibility first. A profile is not the same as a paid Search campaign.",
        actions: ["Sign in with a Google account controlled by the business.", "Create or claim the correct Business Profile and choose the closest category.", "Use the real business name, eligible address or service area, phone, and website."],
      },
      {
        title: "Verify and complete the details",
        introduction: "Google may require verification before all profile features become available. Follow the verification method offered in the account.",
        actions: ["Complete the verification process requested for this business.", "Add accurate opening hours, services, photos, and a concise description.", "Check that the phone number and website work and match your other business profiles."],
      },
      {
        title: "Prepare for local searches",
        introduction: "Keep your profile useful and consistent so local customers can understand the offer quickly.",
        actions: ["Add the products or services customers most often ask about.", "Write down the main local phrases customers use when searching.", "Set a reminder to review details and answer new customer questions."],
      },
      {
        title: "Measure before paying for ads",
        introduction: "With a limited budget, first confirm that calls, messages, and website enquiries can be handled reliably.",
        actions: ["Test the call, directions, and website actions on a phone.", "Record enquiries and the service or location they came from.", "Only consider a paid Search test after choosing a weekly spend cap and end date."],
      },
    ] : [
      {
        title: "Prepare your Google account",
        introduction: "Use a business-controlled Google account. Set up or claim a Business Profile as well when local presence matters.",
        actions: ["Sign in with an account the business controls and secure it with two-step verification.", "Confirm the destination page, phone number, and enquiry handling are ready.", "Set up or claim an accurate Business Profile for local address or service-area visibility."],
      },
      {
        title: "Create a focused Search campaign",
        introduction: "Start with one clear business goal, service, and geographic area rather than targeting every search at once.",
        actions: ["Create a Search campaign and choose a goal such as qualified calls or website enquiries.", "Select only the locations the business can actually serve.", "Choose the language and campaign settings that fit the local customer base."],
      },
      {
        title: "Choose keywords and write ads",
        introduction: "Match the ad to searches with a clear need. Avoid broad terms that attract people the business cannot serve.",
        actions: ["List specific service, product, and location phrases customers might search.", "Group closely related phrases and review suggested search terms before adding them.", "Write an accurate ad with one benefit and a clear next step; use a relevant landing page."],
      },
      {
        title: "Set spend limits and review",
        introduction: "Check billing and the full customer path before launching. Ad interfaces and billing options can vary by account.",
        actions: ["Enter billing details only in the official Google Ads account.", "Set a daily budget and campaign end or review date within the agreed monthly budget.", "Preview the ad, test the destination and phone, and confirm tracking before publishing."],
      },
    ],
  },
  TikTok: {
    id: "TikTok",
    mark: "♪",
    color: "#222222",
    background: "#F0F1F3",
    subtitle: "Short-form video discovery",
    recommendation: {
      Starter: "Not in the starter mix by default; consider organic video only if your customers use TikTok and you can post consistently.",
      Growing: "Not in the core four; test short videos organically before allocating campaign spend.",
      Expanded: "Test short, native-feeling videos for younger or video-first audiences; scale only after a small creative test works.",
    },
    share: { Starter: 0, Growing: 0, Expanded: 24 },
    setup: () => [
      { title: "Create a business account", introduction: "Start with an account the business controls and check that the platform is available for the intended business use in your region.", actions: ["Create an account with a business-controlled email or phone number.", "Switch to a Business Account if it fits your needs and review the available features.", "Add two-factor security and keep recovery details with the business." ] },
      { title: "Complete your profile", introduction: "Make the business recognizable and give interested viewers a next step.", actions: ["Choose a consistent username, logo or profile image, and business category.", "Write a short bio and add a working contact or website link if available.", "Review privacy, comment, and message settings before publishing." ] },
      { title: "Plan your first videos", introduction: "Use clear, useful videos that fit the platform rather than reposting an unrelated advertisement.", actions: ["Plan a simple product demonstration, behind-the-scenes clip, or customer FAQ.", "Write a strong opening line and one clear call to action.", "Use licensed audio and obtain permission from anyone shown in the video." ] },
      { title: "Publish and evaluate", introduction: "Test organic response first, then consider promotion only if the audience and offer fit.", actions: ["Publish one video and check captions, sound, and links on a phone.", "Review useful signals such as watch time, saves, questions, and profile visits.", "If promoting, choose a relevant local audience, spend cap, and campaign end date." ] },
    ],
  },
  YouTube: {
    id: "YouTube",
    mark: "▶",
    color: "#D93025",
    background: "#FFF0EF",
    subtitle: "Demonstrations and helpful video",
    recommendation: {
      Starter: "Not in the starter mix by default; begin only if the business can make simple, useful videos with available time.",
      Growing: "Not in the core four; use occasional demonstrations if customers need to see how the product or service works.",
      Expanded: "Use searchable demonstrations and customer education videos, then promote only the strongest content.",
    },
    share: { Starter: 0, Growing: 0, Expanded: 24 },
    setup: () => [
      { title: "Create the business channel", introduction: "Set up the channel under a business-controlled Google account so ownership is clear.", actions: ["Sign in with the business Google account and create the channel with its public name.", "Choose a memorable handle and enable account security protections.", "Confirm the appropriate account owners and recovery method." ] },
      { title: "Add channel information", introduction: "Give a new viewer enough context to understand what the business does and where it operates.", actions: ["Add a clear profile image and channel banner.", "Write a short description with products or services, location, and contact route.", "Add accurate website and social links in the channel profile." ] },
      { title: "Prepare a useful first video", introduction: "Choose a question or demonstration that helps the target customer make a decision.", actions: ["Plan a short product demo, service walkthrough, or answer to a common customer question.", "Record clear sound and stable video; get permission for people, music, and locations shown.", "Prepare a descriptive title, thumbnail, captions, and a simple next step." ] },
      { title: "Publish and connect the channel", introduction: "Check the video and destination before sharing it across other customer touchpoints.", actions: ["Upload the video and review visibility and audience settings.", "Open the video on a phone to confirm audio, captions, thumbnail, and links.", "Share it on relevant business profiles and review views and enquiries before paying to promote." ] },
    ],
  },
};

const CHANNELS_BY_TIER: Record<BudgetTier, ChannelId[]> = {
  Starter: ["Facebook", "Instagram", "WhatsApp", "Google Search"],
  Growing: ["Facebook", "Instagram", "WhatsApp", "Google Search"],
  Expanded: ["Facebook", "Instagram", "WhatsApp", "Google Search", "TikTok", "YouTube"],
};

function normaliseAllocations(value: unknown): ChannelAllocations {
  const result = { ...EMPTY_ALLOCATIONS };
  if (!value || typeof value !== "object") return result;
  const source = value as Record<string, unknown>;
  for (const id of Object.keys(EMPTY_ALLOCATIONS) as ChannelId[]) {
    if (typeof source[id] === "number" && Number.isFinite(source[id])) {
      result[id] = Math.max(0, Math.floor(source[id]));
    }
  }
  return result;
}

function createDefaultAllocations(tier: BudgetTier, total: number): ChannelAllocations {
  const result = { ...EMPTY_ALLOCATIONS };
  const channels = CHANNELS_BY_TIER[tier];
  const amount = Math.max(0, Math.floor(total));
  const totalWeight = channels.reduce((sum, id) => sum + CHANNELS[id].share[tier], 0);
  let distributed = 0;
  channels.forEach((id, index) => {
    const value = index === channels.length - 1
      ? amount - distributed
      : Math.round(amount * CHANNELS[id].share[tier] / totalWeight);
    result[id] = value;
    distributed += value;
  });
  return result;
}

function keepTierAllocations(source: ChannelAllocations, channelIds: ChannelId[]): ChannelAllocations {
  const result = { ...EMPTY_ALLOCATIONS };
  channelIds.forEach((id) => { result[id] = source[id]; });
  return result;
}

function totalForChannels(allocations: ChannelAllocations, channelIds: ChannelId[]) {
  return channelIds.reduce((total, id) => total + allocations[id], 0);
}

function persistChannelAllocations(
  allocations: ChannelAllocations,
  monthlyBudget: number,
  channelIds: ChannelId[],
  announce = true,
) {
  const total = Math.min(monthlyBudget, totalForChannels(allocations, channelIds));
  const mix = JSON.stringify({ budget: monthlyBudget, allocations });
  const allocationsJson = JSON.stringify(allocations);
  const totalText = String(total);
  let changed = true;
  try {
    changed = window.localStorage.getItem(CHANNEL_MIX_STORAGE_KEY) !== mix
      || window.localStorage.getItem(ALLOCATIONS_STORAGE_KEY) !== allocationsJson
      || window.localStorage.getItem(ALLOCATED_BUDGET_STORAGE_KEY) !== totalText;
    if (changed) {
      window.localStorage.setItem(CHANNEL_MIX_STORAGE_KEY, mix);
      window.localStorage.setItem(ALLOCATIONS_STORAGE_KEY, allocationsJson);
      window.localStorage.setItem(ALLOCATED_BUDGET_STORAGE_KEY, totalText);
    }
  } catch {
    // The allocation stays editable in memory if browser storage is unavailable.
  }
  if (announce && changed) {
    window.dispatchEvent(new CustomEvent(ALLOCATION_CHANGE_EVENT, { detail: { source: "channel-mix" } }));
  }
}

function formatLkr(value: number) {
  return `LKR ${Math.round(value).toLocaleString("en-LK")}`;
}

function normaliseProgress(raw: string | null): Partial<Record<ChannelId, ChannelProgress>> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const result: Partial<Record<ChannelId, ChannelProgress>> = {};
    for (const id of Object.keys(CHANNELS) as ChannelId[]) {
      const value = (parsed as Record<string, unknown>)[id];
      if (!value || typeof value !== "object") continue;
      const candidate = value as Partial<ChannelProgress>;
      const checked: Record<number, string[]> = {};
      if (candidate.checked && typeof candidate.checked === "object") {
        for (const [key, actions] of Object.entries(candidate.checked)) {
          if (Array.isArray(actions)) checked[Number(key)] = actions.filter((action): action is string => typeof action === "string");
        }
      }
      result[id] = {
        currentStep: typeof candidate.currentStep === "number" ? Math.max(0, Math.min(4, candidate.currentStep)) : 0,
        checked,
        complete: candidate.complete === true,
      };
    }
    return result;
  } catch {
    return {};
  }
}

function ChannelMark({ channel, completed }: { channel: ChannelConfig; completed: boolean }) {
  return (
    <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-[16px] text-[25px] font-bold" style={{ color: channel.color, backgroundColor: channel.background }} aria-hidden="true">
      {channel.mark}
      {completed && <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full border-2 border-white bg-[#24834d] text-white"><Check size={11} strokeWidth={3} /></span>}
    </span>
  );
}

export default function RecommendedMarketingChannels({
  monthlyBudget,
  selectedChannels,
}: {
  monthlyBudget: number;
  selectedChannels: string[];
}) {
  const tier: BudgetTier = monthlyBudget >= 100_000 ? "Expanded" : monthlyBudget >= 25_000 ? "Growing" : "Starter";
  const [progress, setProgress] = useState<Partial<Record<ChannelId, ChannelProgress>>>({});
  const [activeChannel, setActiveChannel] = useState<ChannelId | null>(null);
  const [allocations, setAllocations] = useState<ChannelAllocations>(() => createDefaultAllocations(tier, monthlyBudget));
  const [allocationsReady, setAllocationsReady] = useState(false);
  const [allocationChannel, setAllocationChannel] = useState<ChannelId | null>(null);
  const [allocationDraft, setAllocationDraft] = useState("");
  const [allocationError, setAllocationError] = useState("");
  const previousBudget = useRef(monthlyBudget);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setProgress(normaliseProgress(window.localStorage.getItem(STORAGE_KEY)));
      } catch {
        // Setup remains available in memory when browser storage is unavailable.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const channelIds = useMemo(() => {
    const recommended = [...CHANNELS_BY_TIER[tier]];
    const preferred = new Set(selectedChannels.filter((item): item is ChannelId => item in CHANNELS));
    return recommended.sort((a, b) => Number(preferred.has(b)) - Number(preferred.has(a)));
  }, [selectedChannels, tier]);

  useEffect(() => {
    const budgetChanged = previousBudget.current !== monthlyBudget;
    previousBudget.current = monthlyBudget;
    const timer = window.setTimeout(() => {
      let next: ChannelAllocations | null = null;
      try {
        const savedMix = window.localStorage.getItem(CHANNEL_MIX_STORAGE_KEY);
        if (savedMix) {
          const parsed: unknown = JSON.parse(savedMix);
          if (parsed && typeof parsed === "object") {
            const record = parsed as { budget?: unknown; allocations?: unknown };
            if (record.budget === monthlyBudget && record.allocations) {
              const candidate = keepTierAllocations(normaliseAllocations(record.allocations), channelIds);
              if (totalForChannels(candidate, channelIds) <= monthlyBudget) next = candidate;
            }
          }
        }

        if (!next && !budgetChanged) {
          const storedTotal = window.localStorage.getItem(ALLOCATED_BUDGET_STORAGE_KEY);
          if (storedTotal !== null && Number.isFinite(Number(storedTotal))) {
            const targetTotal = Math.max(0, Math.min(monthlyBudget, Number(storedTotal)));
            next = createDefaultAllocations(tier, targetTotal);
          } else {
            const legacy = window.localStorage.getItem(ALLOCATIONS_STORAGE_KEY);
            if (legacy) {
              const legacyChannels = keepTierAllocations(normaliseAllocations(JSON.parse(legacy)), channelIds);
              const legacyTotal = totalForChannels(legacyChannels, channelIds);
              if (legacyTotal > 0 && legacyTotal <= monthlyBudget) next = legacyChannels;
            }
          }
        }
      } catch {
        // Use the budget-band defaults if saved data is invalid or unavailable.
      }

      if (!next) next = createDefaultAllocations(tier, monthlyBudget);
      setAllocations(next);
      setAllocationsReady(true);
      persistChannelAllocations(next, monthlyBudget, channelIds, false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [channelIds, monthlyBudget, tier]);

  useEffect(() => {
    if (!allocationsReady) return;
    const handleMeterAllocationChange = (event: Event) => {
      const source = (event as CustomEvent<{ source?: string }>).detail?.source;
      if (source === "channel-mix") return;
      try {
        const storedTotal = window.localStorage.getItem(ALLOCATED_BUDGET_STORAGE_KEY);
        if (storedTotal === null || !Number.isFinite(Number(storedTotal))) return;
        const targetTotal = Math.max(0, Math.min(monthlyBudget, Number(storedTotal)));
        if (targetTotal === totalForChannels(allocations, channelIds)) return;
        const next = createDefaultAllocations(tier, targetTotal);
        setAllocations(next);
        persistChannelAllocations(next, monthlyBudget, channelIds, false);
      } catch {
        // Keep the current in-memory allocation if browser storage is unavailable.
      }
    };
    window.addEventListener(ALLOCATION_CHANGE_EVENT, handleMeterAllocationChange);
    return () => window.removeEventListener(ALLOCATION_CHANGE_EVENT, handleMeterAllocationChange);
  }, [allocations, allocationsReady, channelIds, monthlyBudget, tier]);

  const saveProgress = (channel: ChannelId, next: ChannelProgress) => {
    setProgress((current) => {
      const updated = { ...current, [channel]: next };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // The guide remains usable when browser storage is unavailable.
      }
      return updated;
    });
  };

  const currentProgress = activeChannel ? (progress[activeChannel] ?? EMPTY_PROGRESS) : EMPTY_PROGRESS;
  const activeSteps = activeChannel ? CHANNELS[activeChannel].setup(tier) : [];
  const activeStepIndex = Math.min(currentProgress.currentStep, Math.max(0, activeSteps.length - 1));
  const activeStep = activeSteps[activeStepIndex];
  const checkedActions = currentProgress.checked[activeStepIndex] ?? [];
  const currentStepDone = Boolean(activeStep && activeStep.actions.every((action) => checkedActions.includes(action)));

  const updateChecklist = (action: string) => {
    if (!activeChannel || !activeStep) return;
    const current = progress[activeChannel] ?? EMPTY_PROGRESS;
    const existing = current.checked[activeStepIndex] ?? [];
    const checked = existing.includes(action) ? existing.filter((item) => item !== action) : [...existing, action];
    saveProgress(activeChannel, { ...current, checked: { ...current.checked, [activeStepIndex]: checked } });
  };

  const continueStep = () => {
    if (!activeChannel || !currentStepDone) return;
    const current = progress[activeChannel] ?? EMPTY_PROGRESS;
    if (activeStepIndex === activeSteps.length - 1) {
      saveProgress(activeChannel, { ...current, currentStep: activeStepIndex, complete: true });
      return;
    }
    saveProgress(activeChannel, { ...current, currentStep: activeStepIndex + 1, complete: false });
  };

  const allocatedTotal = totalForChannels(allocations, channelIds);
  const availableTotal = Math.max(0, monthlyBudget - allocatedTotal);
  const maxAllocation = allocationChannel
    ? Math.max(0, monthlyBudget - (allocatedTotal - allocations[allocationChannel]))
    : monthlyBudget;
  const maxSliderPercent = monthlyBudget > 0 ? Math.min(100, (maxAllocation / monthlyBudget) * 100) : 0;
  const recommendedPercent = allocationChannel ? CHANNELS[allocationChannel].share[tier] : 0;
  const sliderStepPercent = monthlyBudget > 0 ? 10_000 / monthlyBudget : 0.1;
  const sliderPercent = monthlyBudget > 0
    ? Math.min(maxSliderPercent, Math.max(0, (Number(allocationDraft) / monthlyBudget) * 100))
    : 0;
  const allocationPercent = Math.round(sliderPercent * 10) / 10;
  const currentRecommendation = channelIds.map((id) => ({
    channel: CHANNELS[id],
    spend: allocations[id] ?? 0,
  }));

  const closePopup = () => setActiveChannel(null);
  const openAllocationEditor = (channel: ChannelId) => {
    setAllocationChannel(channel);
    setAllocationDraft(String(allocations[channel] ?? 0));
    setAllocationError("");
  };
  const closeAllocationEditor = () => {
    setAllocationChannel(null);
    setAllocationError("");
  };
  const saveAllocation = () => {
    if (!allocationChannel) return;
    const amount = Number(allocationDraft);
    if (!Number.isFinite(amount) || amount < 0) {
      setAllocationError("Enter a valid amount.");
      return;
    }
    if (amount > maxAllocation) {
      setAllocationError(`This channel can use up to ${formatLkr(maxAllocation)}.`);
      return;
    }
    const next = { ...allocations, [allocationChannel]: Math.floor(amount) };
    setAllocations(next);
    persistChannelAllocations(next, monthlyBudget, channelIds);
    closeAllocationEditor();
  };

  return (
    <>
      <section className="flex h-full min-w-0 flex-col overflow-hidden rounded-[24px] border border-[#dfe9e1] bg-white shadow-[0_10px_30px_rgba(31,66,46,0.045)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf1ed] bg-[linear-gradient(110deg,#f8fbf8_0%,#ffffff_72%)] px-5 py-5 sm:px-6">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#668076]">YOUR CHANNEL MIX</p>
            <h2 className="mt-1 text-[19px] font-semibold tracking-[-0.025em] text-[#203b2f]">Recommended marketing channels</h2>
          </div>
          <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[#dfe9e1] bg-white px-3 text-[11px] font-semibold text-[#41614c] shadow-sm"><span className="h-1.5 w-1.5 rounded-full bg-[#54a16b]" />{tier} · {formatLkr(monthlyBudget)}</span>
        </div>

        <div className="flex flex-1 flex-col divide-y divide-[#edf1ed] px-4 sm:px-5">
          {currentRecommendation.map(({ channel, spend }) => {
            const channelProgress = progress[channel.id] ?? EMPTY_PROGRESS;
            const complete = channelProgress.complete;
            const started = channelProgress.currentStep > 0 || Object.values(channelProgress.checked).some((items) => items.length > 0);
            return (
              <article key={channel.id} className={`flex min-w-0 flex-1 flex-wrap items-center gap-2.5 py-3 sm:flex-nowrap ${complete ? "bg-[#fbfefb]" : ""}`}>
                <ChannelMark channel={channel} completed={complete} />
                <div className="min-w-0 flex-1 basis-[calc(100%-60px)] sm:basis-auto">
                  <h3 className="truncate text-[13px] font-semibold text-[#304a39]">{channel.id === "WhatsApp" ? "WhatsApp Business" : channel.id}</h3>
                  <p className="line-clamp-2 text-[10px] leading-4 text-[#819087]">{channel.subtitle}</p>
                </div>
                <div className="flex w-full items-center justify-between gap-2 pl-[58px] sm:w-auto sm:shrink-0 sm:justify-end sm:pl-0">
                  <button type="button" onClick={() => openAllocationEditor(channel.id)} aria-label={`Edit ${channel.id} allocation, currently ${formatLkr(spend)} per month`} title="Edit allocation" className="rounded-sm border-b border-dashed border-[#b6c9bb] text-right text-[11px] font-semibold text-[#42624c] transition hover:border-[#2f6b4f] hover:text-[#24563f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] sm:text-[10px]">{formatLkr(spend)}</button>
                  <button type="button" onClick={() => setActiveChannel(channel.id)} className={`inline-flex h-8 w-[92px] shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] focus-visible:ring-offset-2 sm:w-[84px] sm:text-[10px] ${complete ? "border border-[#b9dbc2] bg-white text-[#287144] hover:bg-[#f0f8f2]" : "bg-[#2f6b4f] text-white shadow-sm hover:bg-[#24563f]"}`}>
                    {complete ? "Review" : started ? "Continue" : "Set up"}<ChevronRight size={12} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#edf1ed] bg-[#fbfcfb] px-5 py-3 text-[10px] font-medium text-[#728178] sm:px-6">
          <span>Allocated to channels {formatLkr(allocatedTotal)}</span>
          <span>Unallocated {formatLkr(availableTotal)}</span>
        </div>
      </section>

      {allocationChannel && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-[#10291f]/50 p-4 backdrop-blur-sm" onClick={closeAllocationEditor} onKeyDown={(event) => { if (event.key === "Escape") closeAllocationEditor(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="channel-allocation-title" className="w-full max-w-[430px] rounded-[22px] border border-[#dce7de] bg-white p-5 shadow-[0_24px_80px_rgba(12,35,25,0.28)] sm:p-6" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#779080]">MONTHLY CHANNEL BUDGET</p>
                <h2 id="channel-allocation-title" className="mt-1 text-[20px] font-semibold text-[#203c30]">{allocationChannel === "WhatsApp" ? "WhatsApp Business" : allocationChannel}</h2>
              </div>
              <button type="button" onClick={closeAllocationEditor} aria-label="Close allocation editor" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#dce7de] text-[#51665a] transition hover:bg-[#f2f7f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f]"><X size={16} /></button>
            </div>
            <form className="mt-5" onSubmit={(event) => { event.preventDefault(); saveAllocation(); }}>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="channel-allocation-slider" className="text-[12px] font-medium text-[#52665a]">Monthly allocation</label>
                <span className="rounded-full bg-[#edf5ef] px-2.5 py-1 text-[12px] font-semibold text-[#355a48]">{allocationPercent}%</span>
              </div>
              <div className="relative mt-4 h-3">
                <input id="channel-allocation-slider" type="range" min="0" max="100" step={sliderStepPercent} value={sliderPercent} disabled={maxAllocation <= 0} onChange={(event) => { const requestedPercent = Number(event.target.value); const cappedPercent = Math.min(maxSliderPercent, Math.max(0, requestedPercent)); const amount = Math.min(maxAllocation, Math.round(monthlyBudget * cappedPercent / 100 / 100) * 100); setAllocationDraft(String(amount)); setAllocationError(""); }} aria-label={`Set ${allocationChannel} budget allocation percentage`} aria-valuetext={`${allocationPercent}% of monthly budget; maximum ${Math.round(maxSliderPercent)}%`} className="absolute inset-0 z-10 h-3 w-full cursor-pointer appearance-none rounded-full bg-[#dbe7dc] accent-[#2f6b4f] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#d7ead8] disabled:cursor-not-allowed disabled:opacity-60" />
                <span aria-hidden="true" className="pointer-events-none absolute top-0 z-20 h-3 w-[2px] -translate-x-1/2 rounded-full bg-[#c88b39]" style={{ left: `${recommendedPercent}%` }} />
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-[#87938a]"><span>0%</span><span>100%</span></div>
              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#e2ebe3] bg-[#f8fbf8] px-4 py-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#829087]">Channel budget</p>
                  <p className="mt-0.5 text-[18px] font-semibold text-[#304a39]">{formatLkr(Number(allocationDraft) || 0)}</p>
                </div>
                <span className="rounded-full bg-[#edf5ef] px-2.5 py-1 text-[11px] font-semibold text-[#355a48]">{allocationPercent}% of budget</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[10px] text-[#78877e]">
                <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-[2px] rounded-full bg-[#c88b39]" />Recommended: {recommendedPercent}%</span>
                <span>Maximum: {Math.round(maxSliderPercent)}%</span>
              </div>
              <p className="mt-2 text-[11px] text-[#78877e]">Maximum for this channel: {formatLkr(maxAllocation)}.</p>
              <p className="mt-1 text-[11px] leading-4 text-[#78877e]">{availableTotal > 0 ? `${formatLkr(availableTotal)} is unallocated. Reduce another channel to free more.` : "No budget is unallocated. Reduce another channel first to increase this one."}</p>
              {allocationError && <p role="alert" className="mt-2 text-[11px] font-medium text-[#b64c45]">{allocationError}</p>}
              <div className="mt-6 flex justify-end gap-2 border-t border-[#edf1ed] pt-4">
                <button type="button" onClick={closeAllocationEditor} className="h-10 rounded-xl border border-[#d7e2da] bg-white px-4 text-[12px] font-semibold text-[#52665a] transition hover:bg-[#f5f8f5]">Cancel</button>
                <button type="submit" className="h-10 rounded-xl bg-[#2f6b4f] px-5 text-[12px] font-semibold text-white transition hover:bg-[#24563f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] focus-visible:ring-offset-2">Save</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {activeChannel && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center bg-[#10291f]/55 p-2 backdrop-blur-sm sm:p-5" onClick={closePopup} onKeyDown={(event) => { if (event.key === "Escape") closePopup(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="channel-setup-title" className="flex h-[min(760px,calc(100dvh-16px))] w-full max-w-[1040px] flex-col overflow-hidden rounded-[24px] border border-white/80 bg-white shadow-[0_24px_80px_rgba(12,35,25,0.30)] sm:h-[min(760px,calc(100dvh-40px))]" onClick={(event) => event.stopPropagation()}>
            <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#e8eee9] bg-[linear-gradient(110deg,#f8fbf8,#ffffff)] px-4 py-4 sm:px-7 sm:py-5">
              <div className="flex min-w-0 items-center gap-3">
                <ChannelMark channel={CHANNELS[activeChannel]} completed={currentProgress.complete} />
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#779080]">CHANNEL SETUP · {tier.toUpperCase()} PLAN</p>
                  <h2 id="channel-setup-title" className="mt-0.5 truncate text-[18px] font-semibold tracking-[-0.02em] text-[#243e30] sm:text-[21px]">{activeChannel === "WhatsApp" ? "WhatsApp Business" : activeChannel}</h2>
                </div>
              </div>
              <button type="button" onClick={closePopup} aria-label="Close channel setup" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#dce7de] bg-white text-[#51665a] transition hover:bg-[#f2f7f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f]"><X size={17} /></button>
            </header>

            <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] sm:grid-rows-1 sm:grid-cols-[226px_minmax(0,1fr)]">
              <aside className="min-h-0 overflow-x-auto border-b border-[#e8eee9] bg-[#f8faf8] px-3 py-3 sm:overflow-y-auto sm:overflow-x-visible sm:border-b-0 sm:border-r sm:px-4 sm:py-5">
                <p className="mb-2 hidden px-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-[#87968c] sm:mb-4 sm:block">Setup steps</p>
                <ol className="relative flex gap-2 sm:block sm:space-y-1.5 sm:before:absolute sm:before:bottom-5 sm:before:left-[17px] sm:before:top-3 sm:before:w-px sm:before:bg-[#d7e4d9]">
                  {activeSteps.map((step, index) => {
                    const past = currentProgress.complete || index < activeStepIndex;
                    const current = !currentProgress.complete && index === activeStepIndex;
                    return (
                      <li key={step.title} aria-current={current ? "step" : undefined} className={`relative flex shrink-0 items-center gap-2 overflow-hidden rounded-xl px-2.5 py-2 transition-all duration-300 ease-out sm:shrink sm:items-start sm:gap-3 sm:px-2 ${current ? "bg-[#edf5ef] opacity-100 sm:min-h-[68px] sm:py-2.5" : past ? "opacity-70 sm:min-h-[35px] sm:py-1.5 sm:opacity-55" : "opacity-55 sm:min-h-[35px] sm:py-1.5 sm:opacity-45"}`}>
                        <span className={`relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[10px] font-semibold transition-all duration-300 sm:h-7 sm:w-7 sm:text-[11px] ${past ? "border-[#78a884] bg-[#e8f4eb] text-[#37744a]" : current ? "border-[#2f6b4f] bg-[#2f6b4f] text-white shadow-[0_0_0_3px_rgba(47,107,79,0.10)]" : "border-[#d1ddd3] bg-white text-[#87958b]"}`}>
                          {past ? <Check size={12} strokeWidth={3} /> : index + 1}
                        </span>
                        <span className={`min-w-0 whitespace-nowrap text-[11px] leading-4 transition-all duration-300 sm:whitespace-normal sm:pt-1 ${current ? "font-semibold text-[#345943]" : past ? "font-medium text-[#738579]" : "font-medium text-[#98a39b]"}`}>{step.title}</span>
                      </li>
                    );
                  })}
                </ol>
                <div className="mt-5 hidden rounded-xl border border-[#e2ebe3] bg-white p-3 sm:block">
                  <div className="flex items-center gap-2 text-[#5b7863]"><ShieldCheck size={15} /><span className="text-[10px] font-semibold">Keep accounts secure</span></div>
                  <p className="mt-1.5 text-[10px] leading-4 text-[#87938a]">Use business-owned contact details, strong passwords, and two-step verification wherever available.</p>
                </div>
              </aside>

              <div className="flex min-h-0 flex-col overflow-y-auto px-4 py-5 sm:px-8 sm:py-7">
                {currentProgress.complete ? (
                  <div className="m-auto w-full max-w-[600px] text-center">
                    <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#e8f6ec] text-[#238149] shadow-[0_0_0_8px_rgba(232,246,236,0.65)]"><Check size={30} strokeWidth={3} /></span>
                    <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#70917a]">SETUP CHECKLIST COMPLETE</p>
                    <h3 className="mt-2 text-[22px] font-semibold tracking-[-0.03em] text-[#244231]">{activeChannel === "WhatsApp" ? "WhatsApp Business" : activeChannel} is ready to use</h3>
                    <p className="mx-auto mt-3 max-w-[480px] text-[13px] leading-6 text-[#75847a]">You marked each setup step complete. The green check on the channel card will stay visible on this device.</p>
                    <div className="mt-6 rounded-2xl border border-[#e1ece3] bg-[#f8fbf8] p-4 text-left">
                      <p className="text-[11px] font-semibold text-[#47654f]">Before launching, double-check</p>
                      <ul className="mt-2 space-y-2 text-[11px] leading-5 text-[#79877e]">{["Business account access and recovery details are secure.", "Contact links, hours, prices, and service area are accurate.", "Any paid promotion has a clear limit and review date."].map((item) => <li key={item} className="flex gap-2"><Check size={13} className="mt-1 shrink-0 text-[#63a06d]" />{item}</li>)}</ul>
                    </div>
                  </div>
                ) : activeStep ? (
                  <div className="mx-auto flex w-full max-w-[680px] flex-1 flex-col">
                    <div className="mb-5 flex items-center justify-between gap-3">
                      <span className="rounded-full bg-[#edf5ef] px-3 py-1.5 text-[10px] font-semibold text-[#4b7155]">STEP {activeStepIndex + 1} OF {activeSteps.length}</span>
                      <span className="text-[10px] font-medium text-[#89958c]">{Math.round((activeStepIndex / activeSteps.length) * 100)}% complete</span>
                    </div>
                    <h3 className="text-[22px] font-semibold leading-tight tracking-[-0.03em] text-[#243e30] sm:text-[26px]">{activeStep.title}</h3>
                    <p className="mt-2 max-w-[610px] text-[13px] leading-6 text-[#718077]">{activeStep.introduction}</p>
                    <div className="mt-6 space-y-2.5">
                      {activeStep.actions.map((action) => {
                        const isChecked = checkedActions.includes(action);
                        return (
                          <button key={action} type="button" role="checkbox" aria-checked={isChecked} onClick={() => updateChecklist(action)} className={`group flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition sm:p-4 ${isChecked ? "border-[#c9e2ce] bg-[#f2f9f3]" : "border-[#e3ebe4] bg-white hover:border-[#b9d3be] hover:bg-[#fbfdfb]"}`}>
                            <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition ${isChecked ? "border-[#388251] bg-[#388251] text-white" : "border-[#c7d5ca] bg-white text-transparent group-hover:border-[#80a789]"}`}><Check size={13} strokeWidth={3} /></span>
                            <span className={`text-[12px] leading-[1.65] sm:text-[13px] ${isChecked ? "text-[#55715c]" : "text-[#53665a]"}`}>{action}</span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-[#edf1ed] pt-5">
                      <p className="flex items-center gap-1.5 text-[10px] leading-4 text-[#8a978e]"><ShieldCheck size={13} className="shrink-0 text-[#77967d]" />This guide tracks your checklist; it does not connect an external account.</p>
                      <div className="flex items-center gap-2">
                        {activeStepIndex > 0 && <button type="button" onClick={() => saveProgress(activeChannel, { ...currentProgress, currentStep: activeStepIndex - 1 })} className="h-10 rounded-xl border border-[#d9e4db] bg-white px-4 text-[12px] font-semibold text-[#587060] transition hover:bg-[#f4f8f5]">Back</button>}
                        <button type="button" onClick={continueStep} disabled={!currentStepDone} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2f6b4f] px-4 text-[12px] font-semibold text-white transition hover:bg-[#24563f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[#aab9ae]">{activeStepIndex === activeSteps.length - 1 ? "Finish setup" : "Complete step"}<ArrowRight size={14} /></button>
                      </div>
                    </div>
                  </div>
                ) : null}

                {currentProgress.complete && <div className="mt-5 flex justify-end border-t border-[#edf1ed] pt-4"><button type="button" onClick={closePopup} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2f6b4f] px-5 text-[12px] font-semibold text-white transition hover:bg-[#24563f]">Done<ArrowRight size={14} /></button></div>}
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
