"use client";

import React from "react";
import { BudgetBand } from "@/types/marketing";

interface BudgetBandSectionProps {
  monthlyBudget: number;
  onBudgetChange: (amount: number) => void;
  hasSetBudget: boolean;
}

const BANDS: { band: BudgetBand; label: string; range: string }[] = [
  { band: "Low", label: "Starter", range: "LKR 10,000–24,000" },
  { band: "Medium", label: "Growing", range: "LKR 25,000–99,000" },
  { band: "High", label: "Expanded", range: "LKR 100,000+" },
];

function getBudgetBand(amount: number): BudgetBand {
  if (amount >= 100_000) return "High";
  if (amount >= 25_000) return "Medium";
  return "Low";
}

function formatBudget(amount: number) {
  return `LKR ${amount.toLocaleString("en-LK")}${amount >= 100_000 ? "+" : ""}`;
}

export default function BudgetBandSection({ monthlyBudget, onBudgetChange, hasSetBudget }: BudgetBandSectionProps) {
  const selectedBand = hasSetBudget ? getBudgetBand(monthlyBudget) : null;

  return (
    <section className="w-full">
      <div className="mb-3 sm:mb-2">
        <p className="text-[18px] font-bold leading-6 text-[#173d2c] sm:text-[23px] sm:leading-8">How much can your business comfortably afford to spend on marketing each month?</p>
      </div>

      <div className="rounded-2xl bg-[#f5f9f5] px-4 py-3 text-center sm:px-5 sm:py-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#71877a] sm:text-[12px]">Your monthly budget</p>
        <p aria-live="polite" className="mt-1.5 text-[30px] font-bold tracking-[-0.035em] text-[#234b37] sm:mt-2 sm:text-[42px]">{formatBudget(monthlyBudget)}</p>
      </div>

      <div className="mt-3 px-1">
        <label htmlFor="monthly-marketing-budget" className="sr-only">Monthly marketing budget in Sri Lankan rupees</label>
        <input
          id="monthly-marketing-budget"
          type="range"
          min={10_000}
          max={100_000}
          step={1_000}
          value={monthlyBudget}
          onChange={(event) => onBudgetChange(Number(event.target.value))}
          aria-valuetext={`${formatBudget(monthlyBudget)} per month`}
          className="h-3 w-full cursor-pointer appearance-none rounded-full bg-[#dbe7dc] accent-[#2f6b4f] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#d7ead8]"
        />
        <div className="mt-2 flex justify-between text-[12px] font-medium text-[#78877e]">
          <span>LKR 10,000</span><span>LKR 50,000</span><span>LKR 100,000+</span>
        </div>
      </div>

      <div className="mt-3">
        <p className="mb-2 text-[13px] font-semibold text-[#64746d]">Budget range</p>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {BANDS.map(({ band, label, range }) => {
            const isSelected = selectedBand === band;
            return (
              <div
                key={band}
                aria-current={isSelected ? "true" : undefined}
                className={`rounded-xl border px-3.5 py-2 transition-all ${
                  isSelected
                    ? "border-[#2f6b4f] bg-[#edf6ef] ring-2 ring-[#2f6b4f]/15 shadow-sm"
                    : "border-[#e0e8e1] bg-white"
                }`}
              >
                <span className="text-[12px] font-semibold text-[#294638]">{label}</span>
                  <p className="mt-1 text-[12px] text-[#75847b]">{range}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
