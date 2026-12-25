"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Sidebar from "@/components/sidebar/Sidebar";
import TopNavbar from "@/components/TopNavbar-marketing";
import VisionMissionSection from "@/components/marketing/VisionMissionSection";
import TargetCustomerSection from "@/components/marketing/TargetCustomerSection";
import BudgetBandSection from "@/components/marketing/BudgetBandSection";
import { createMarketingPlan, fetchLatestMarketingPlan, saveMarketingWorkspace, updateMarketingPlan, getValidatedBudgetBand } from "@/lib/marketingApi";
import {
  ACTION_PLAN_CHANGE_EVENT,
  ACTION_PLAN_STORAGE_KEY,
  ALLOCATED_BUDGET_STORAGE_KEY,
  ALLOCATION_CHANGE_EVENT,
  CHANNEL_META,
  CHANNEL_MIX_STORAGE_KEY,
  type ActionPlanTask,
  type ChannelId,
} from "@/lib/marketingBudget";

const SeePlanDashboard = dynamic(() => import("@/components/marketing/SeePlanDashboard"), {
  loading: () => <div className="min-h-0 flex-1 bg-[#f4f7f3]" />,
});

function FuturisticProgress({ step }: { step: number }) {
  const labels = ["Vision & mission", "Target customers", "Monthly budget"];

  return (
    <div
      role="progressbar"
      aria-label="Marketing setup progress"
      aria-valuemin={1}
      aria-valuemax={3}
      aria-valuenow={step}
      className="mx-auto flex w-full max-w-[700px] items-center gap-1 sm:gap-3"
    >
      {labels.map((label, index) => {
        const reached = index < step;
        return (
          <React.Fragment key={label}>
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
              <span
                aria-hidden="true"
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[12px] font-semibold transition-colors duration-500 ease-out sm:h-10 sm:w-10 sm:text-[15px] ${reached ? "border-[#234b37] bg-[#234b37] text-white" : "border-[#d5ded7] bg-white text-[#728078]"}`}
              >
                {index + 1}
              </span>
              <span className={`w-[58px] text-[10px] font-semibold leading-3 transition-colors duration-300 sm:w-auto sm:whitespace-nowrap sm:text-[15px] sm:leading-5 ${reached ? "text-[#263b31]" : "text-[#747d77]"}`}>
                {label}
              </span>
            </div>
            {index < labels.length - 1 && (
              <span
                aria-hidden="true"
                className={`h-[2px] min-w-2 flex-1 rounded-full transition-colors duration-500 ease-out ${index < step - 1 ? "bg-[#789b83]" : "bg-[#e2e5e2]"}`}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

const DEFAULT_PLAN = {
  vision: "To build a trusted, customer-focused business known for quality and reliable service.",
  mission: "We help customers find the products and services they need through fair pricing and dependable support.",
  ageRange: "31–45",
  location: "Colombo District",
  incomeLevel: "Middle income",
  selectedProblems: ["High product prices", "Lack of time"],
  selectedPlatforms: ["Facebook", "WhatsApp"],
  monthlyBudget: 55_000,
};

export default function MarketingPage() {
  const [vision, setVision] = useState(DEFAULT_PLAN.vision);
  const [mission, setMission] = useState(DEFAULT_PLAN.mission);
  const [ageRange, setAgeRange] = useState(DEFAULT_PLAN.ageRange);
  const [location, setLocation] = useState(DEFAULT_PLAN.location);
  const [incomeLevel, setIncomeLevel] = useState(DEFAULT_PLAN.incomeLevel);
  const [selectedProblems, setSelectedProblems] = useState<string[]>([...DEFAULT_PLAN.selectedProblems]);
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([...DEFAULT_PLAN.selectedPlatforms]);
  const [monthlyBudget, setMonthlyBudget] = useState(DEFAULT_PLAN.monthlyBudget);
  const [hasSetBudget, setHasSetBudget] = useState(true);
  const [step, setStep] = useState(1);
  const [activeView, setActiveView] = useState<"form" | "plan">("form");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [planId, setPlanId] = useState<string | null>(null);
  const [founderId, setFounderId] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [workspaceReady, setWorkspaceReady] = useState(false);

  useEffect(() => {
    let active = true;
    let currentFounderId = window.localStorage.getItem("asara-marketing-founder-id") ?? "";
    if (!currentFounderId) {
      currentFounderId = window.crypto.randomUUID();
      window.localStorage.setItem("asara-marketing-founder-id", currentFounderId);
    }
    setFounderId(currentFounderId);
    void fetchLatestMarketingPlan(currentFounderId).then((plan) => {
      if (!active) return;
      if (plan) {
        setVision(plan.vision);
        setMission(plan.mission);
        setAgeRange(plan.ageRange);
        setLocation(plan.location);
        setIncomeLevel(plan.incomeLevel);
        setSelectedProblems(plan.selectedProblems);
        setSelectedPlatforms(plan.selectedPlatforms);
        setMonthlyBudget(plan.monthlyBudget);
        setPlanId(plan.id);
        setActiveView("plan");

        const allocations: Partial<Record<ChannelId, number>> = {};
        for (const channel of plan.channels) {
          if (channel.channelKey in CHANNEL_META) {
            allocations[channel.channelKey as ChannelId] = channel.allocatedAmount;
          }
        }
        try {
          window.localStorage.setItem(CHANNEL_MIX_STORAGE_KEY, JSON.stringify({ budget: plan.monthlyBudget, allocations }));
          window.localStorage.setItem(ALLOCATED_BUDGET_STORAGE_KEY, String(plan.channels.reduce((sum, channel) => sum + channel.allocatedAmount, 0)));
          const tasks: ActionPlanTask[] = plan.tasks.map((task, index) => ({
            id: `saved-${index}`,
            weekIndex: task.weekIndex,
            dayIndex: task.dayIndex,
            channel: task.channelKey as ChannelId,
            title: task.title,
            description: task.description,
            budget: task.budget,
            completed: task.completed,
          }));
          window.localStorage.setItem(ACTION_PLAN_STORAGE_KEY, JSON.stringify(tasks));
        } catch {
          setSaveError("Saved plan loaded, but browser storage could not be updated.");
        }
      }
      setWorkspaceReady(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!workspaceReady || !planId || activeView !== "plan") return;
    let timer: number | undefined;
    const saveWorkspace = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(async () => {
        try {
          const allocationsRecord = JSON.parse(window.localStorage.getItem(CHANNEL_MIX_STORAGE_KEY) ?? "{}") as { allocations?: Record<string, number> };
          const allocations = allocationsRecord.allocations ?? {};
          const total = Number(window.localStorage.getItem(ALLOCATED_BUDGET_STORAGE_KEY) ?? monthlyBudget);
          const channelKeys = Object.keys(allocations).filter((key) => key in CHANNEL_META);
          const channels = channelKeys.map((channelKey) => ({
            channelKey,
            name: CHANNEL_META[channelKey as ChannelId].label,
            category: "organic" as const,
            description: "",
            allocatedAmount: Math.max(0, Math.floor(allocations[channelKey] ?? 0)),
            sharePercent: total > 0 ? Math.round((allocations[channelKey] / total) * 100) : 0,
            isRecommended: true,
          }));
          const tasks = JSON.parse(window.localStorage.getItem(ACTION_PLAN_STORAGE_KEY) ?? "[]") as ActionPlanTask[];
          const result = await saveMarketingWorkspace(planId, {
            channels,
            tasks: tasks.map((task) => ({
              channelKey: task.channel,
              weekIndex: task.weekIndex,
              dayIndex: task.dayIndex,
              title: task.title,
              description: task.description,
              budget: task.budget,
              completed: task.completed,
            })),
          });
          if (!result) setSaveError("Workspace changes could not be saved. They remain in this browser for now.");
          else setSaveError("");
        } catch {
          setSaveError("Workspace changes could not be saved. They remain in this browser for now.");
        }
      }, 250);
    };
    window.addEventListener(ACTION_PLAN_CHANGE_EVENT, saveWorkspace);
    window.addEventListener(ALLOCATION_CHANGE_EVENT, saveWorkspace);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(ACTION_PLAN_CHANGE_EVENT, saveWorkspace);
      window.removeEventListener(ALLOCATION_CHANGE_EVENT, saveWorkspace);
    };
  }, [activeView, monthlyBudget, planId, workspaceReady]);

  const planPayload = () => ({
    founderId: founderId || undefined,
    vision, mission, ageRange, location, incomeLevel, selectedProblems,
    selectedPlatforms, monthlyBudget, budgetBand: getValidatedBudgetBand(monthlyBudget),
  });

  const saveSettings = async () => {
    if (!planId || saving) return false;
    setSaving(true);
    setSaveError("");
    const result = await updateMarketingPlan(planId, planPayload());
    setSaving(false);
    if (!result) setSaveError("Could not save the plan. Check the backend and try again.");
    else {
      setSaveError("");
      window.dispatchEvent(new CustomEvent(ALLOCATION_CHANGE_EVENT, { detail: { source: "channel-mix" } }));
    }
    return Boolean(result);
  };

  const visionComplete = vision.trim().length > 0 && mission.trim().length > 0;
  const customerComplete = Boolean(ageRange && location && incomeLevel && selectedProblems.length > 0 && selectedPlatforms.length > 0);
  const currentStepComplete = step === 1 ? visionComplete : step === 2 ? customerComplete : hasSetBudget;

  const toggleProblem = (problem: string) => {
    setSelectedProblems((current) => current.includes(problem)
      ? current.filter((item) => item !== problem)
      : [...current, problem]);
  };

  const togglePlatform = (platform: string) => {
    setSelectedPlatforms((current) => current.includes(platform)
      ? current.filter((item) => item !== platform)
      : [...current, platform]);
  };

  const continueStep = async () => {
    if (!currentStepComplete) return;
    if (step < 3) {
      setStep((current) => current + 1);
      return;
    }
    if (saving) return;
    setSaving(true);
    setSaveError("");
    const result = await createMarketingPlan(planPayload());
    setSaving(false);
    if (!result) {
      setSaveError("Could not create the plan. Check the backend and try again.");
      return;
    }
    setPlanId(result.id);
    setActiveView("plan");
  };

  if (activeView === "plan") {
    return (
      <div className="flex h-dvh overflow-hidden bg-[#F4F4F2]">
        <Sidebar
          activeItem="Marketing"
          mobileOpen={mobileMenuOpen}
          onMobileClose={() => setMobileMenuOpen(false)}
        />
        <div className="flex h-dvh min-w-0 flex-1 flex-col overflow-hidden">
          <TopNavbar
            title="Marketing Planning"
            subtitle="Your business marketing workspace."
            onMenuClick={() => setMobileMenuOpen(true)}
            titleClassName="text-[20px] font-semibold tracking-tight sm:text-[24px] lg:text-[28px]"
            subtitleClassName="text-[12px] text-[#5f7a6d] sm:text-[14px]"
          />
          <SeePlanDashboard
            onSaveSettings={saveSettings}
            saving={saving}
            saveError={saveError}
            vision={vision}
            mission={mission}
            ageRange={ageRange}
            location={location}
            incomeLevel={incomeLevel}
            selectedProblems={selectedProblems}
            selectedPlatforms={selectedPlatforms}
            monthlyBudget={monthlyBudget}
            onVisionChange={setVision}
            onMissionChange={setMission}
            onAgeRangeChange={setAgeRange}
            onLocationChange={setLocation}
            onIncomeLevelChange={setIncomeLevel}
            onSelectedProblemsChange={setSelectedProblems}
            onSelectedPlatformsChange={setSelectedPlatforms}
            onMonthlyBudgetChange={setMonthlyBudget}
          />
          {saveError && <p role="status" className="fixed bottom-4 right-4 z-[150] max-w-md rounded-xl bg-white px-4 py-3 text-sm text-red-700 shadow-lg">{saveError}</p>}
        </div>
      </div>
    );
  }

  if (!workspaceReady) return <main className="grid min-h-dvh place-items-center text-sm text-[#5f7a6d]">Loading marketing plan…</main>;

  const helperText = step === 1 && !visionComplete
    ? "Enter your business vision and mission to continue."
    : step === 2 && !customerComplete
      ? "Complete the customer profile and select at least one need and platform."
      : step === 3 && !hasSetBudget
        ? "Move the slider to set your monthly budget."
        : "";
  return (
    <div className="flex h-dvh overflow-hidden bg-[#F4F4F2]">
      <Sidebar
        activeItem="Marketing"
        mobileOpen={mobileMenuOpen}
        onMobileClose={() => setMobileMenuOpen(false)}
      />
      <div className="flex h-dvh min-w-0 flex-1 flex-col overflow-hidden">
        <TopNavbar
          title="Marketing Planning"
          subtitle="Build a practical marketing plan in three quick steps."
          onMenuClick={() => setMobileMenuOpen(true)}
          titleClassName="text-[20px] font-semibold tracking-tight sm:text-[24px] lg:text-[28px]"
          subtitleClassName="text-[12px] text-[#5f7a6d] sm:text-[14px]"
        />
        <main className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto p-3 sm:items-center sm:p-5">
          <div className="flex w-full max-w-[800px] items-center justify-center">
            <div className="flex max-h-[calc(100dvh-96px)] w-full flex-col overflow-hidden rounded-[22px] border border-[#dce5df] bg-white shadow-[0_18px_55px_rgba(31,66,46,0.09)] sm:h-[min(640px,calc(100dvh-148px))] sm:min-h-[440px] sm:rounded-[26px]">
              <div className="shrink-0 px-4 pt-4 sm:px-9 sm:pt-6">
                <FuturisticProgress step={step} />
              </div>
              <div className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto px-4 pt-5 pb-4 sm:px-9 sm:pt-8 sm:pb-3">
                {step === 1 && <VisionMissionSection vision={vision} setVision={setVision} mission={mission} setMission={setMission} />}
                {step === 2 && <TargetCustomerSection ageRange={ageRange} setAgeRange={setAgeRange} location={location} setLocation={setLocation} incomeLevel={incomeLevel} setIncomeLevel={setIncomeLevel} selectedProblems={selectedProblems} toggleProblem={toggleProblem} selectedPlatforms={selectedPlatforms} togglePlatform={togglePlatform} />}
                {step === 3 && <BudgetBandSection monthlyBudget={monthlyBudget} onBudgetChange={(amount) => { setMonthlyBudget(amount); setHasSetBudget(true); }} hasSetBudget={hasSetBudget} />}
              </div>

              <div className={`flex shrink-0 flex-wrap items-center gap-3 border-t border-[#edf1ee] bg-[#fbfcfb] px-4 py-3.5 sm:px-8 sm:py-5 ${helperText ? "justify-between" : "justify-end"}`}>
                {saveError && <p role="alert" className="text-sm text-red-700">{saveError}</p>}
                {helperText && <p aria-live="polite" className="min-h-5 flex-1 text-[11px] leading-5 text-[#7a887f]">{helperText}</p>}
                <div className={`flex w-full items-center gap-3 sm:w-auto ${helperText ? "justify-between" : "justify-end"}`}>
                  <button type="button" disabled={step === 1} onClick={() => setStep((current) => Math.max(1, current - 1))} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#2f6b4f] bg-white px-4 text-[14px] font-semibold text-[#2f6b4f] transition hover:bg-[#f1f7f2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] disabled:pointer-events-none disabled:opacity-0"><ArrowLeft size={15} />Back</button>
                  <button type="button" onClick={continueStep} disabled={!currentStepComplete || saving} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2f6b4f] px-5 text-[14px] font-semibold text-white shadow-sm transition hover:bg-[#245840] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[#aab9ae]">{saving ? "Saving…" : step === 3 ? "Go to plan" : "Continue"}<ArrowRight size={16} /></button>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
