"use client";

import React from "react";
import { ChevronDown } from "lucide-react";
import { PROBLEM_OPTIONS } from "@/data/marketingData";

interface TargetCustomerSectionProps {
  ageRange: string;
  setAgeRange: (val: string) => void;
  location: string;
  setLocation: (val: string) => void;
  incomeLevel: string;
  setIncomeLevel: (val: string) => void;
  selectedProblems: string[];
  toggleProblem: (problem: string) => void;
  selectedPlatforms: string[];
  togglePlatform: (platform: string) => void;
  readOnly?: boolean;
}

const selectClass = "h-11 w-full appearance-none rounded-lg border border-[#cbd7d0] bg-white px-3 pr-9 text-[14px] text-[#283630] outline-none transition focus:border-[#2f6b4f] focus:ring-2 focus:ring-[#dcecdf] disabled:bg-gray-50";

function SelectField({ label, value, onChange, options, placeholder, readOnly }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder: string;
  readOnly: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-[13px] font-medium text-[#35483c]">{label}</span>
      <span className="relative block">
        <select disabled={readOnly} value={value} onChange={(event) => onChange(event.target.value)} className={selectClass}>
          <option value="">{placeholder}</option>
          {options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
        <ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7e71]" />
      </span>
    </label>
  );
}

export default function TargetCustomerSection({
  ageRange,
  setAgeRange,
  location,
  setLocation,
  incomeLevel,
  setIncomeLevel,
  selectedProblems,
  toggleProblem,
  selectedPlatforms,
  togglePlatform,
  readOnly = false,
}: TargetCustomerSectionProps) {
  return (
    <section className="w-full">
      <div className="mb-4 sm:mb-5">
        <p className="text-[18px] font-bold leading-6 text-[#173d2c] sm:text-[23px] sm:leading-8">Tell us who you want to reach and what they need from your business.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField label="Age range" value={ageRange} onChange={setAgeRange} options={["18–30", "31–45", "46–60", "All ages"]} placeholder="Choose age range" readOnly={readOnly} />
        <SelectField label="Location" value={location} onChange={setLocation} options={["Sri Lanka", "Western Province", "Colombo District", "Island-wide Urban", "Global / Export"]} placeholder="Choose location" readOnly={readOnly} />
        <SelectField label="Income level" value={incomeLevel} onChange={setIncomeLevel} options={["Any", "Low to Middle", "Middle income", "Upper middle / High"]} placeholder="Choose income level" readOnly={readOnly} />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[#e4ebe5] bg-[#fbfcfb] p-3.5">
          <div className="mb-3">
            <h3 className="text-[14px] font-medium text-[#35483c]">What is the main problem or need your customers have?</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {PROBLEM_OPTIONS.map((problem) => {
              const isSelected = selectedProblems.includes(problem);
              return (
                <button
                  key={problem}
                  type="button"
                  disabled={readOnly}
                  aria-pressed={isSelected}
                  onClick={() => toggleProblem(problem)}
                  className={`inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-[12px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] focus-visible:ring-offset-1 disabled:opacity-60 ${
                    isSelected
                      ? "border-[#2f6b4f] bg-[#edf6ef] text-[#285c43]"
                      : "border-[#d5e0d7] bg-white text-[#56655c] hover:border-[#9cb9a4]"
                  }`}
                >
                  {problem}
                </button>
              );
            })}
          </div>
        </div>
        <div className="rounded-xl border border-[#e4ebe5] bg-[#fbfcfb] p-3.5">
          <div className="mb-3">
            <h3 className="text-[14px] font-medium text-[#35483c]">Where do your customers spend time?</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {["Facebook", "Instagram", "TikTok", "YouTube", "Google Search", "WhatsApp"].map((platform) => {
              const isSelected = selectedPlatforms.includes(platform);
              return (
                <button
                  key={platform}
                  type="button"
                  disabled={readOnly}
                  aria-pressed={isSelected}
                  onClick={() => togglePlatform(platform)}
                  className={`inline-flex min-h-9 items-center rounded-full border px-3 py-1.5 text-[12px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] focus-visible:ring-offset-1 disabled:opacity-60 ${
                    isSelected
                      ? "border-[#2f6b4f] bg-[#edf6ef] text-[#285c43]"
                      : "border-[#d5e0d7] bg-white text-[#56655c] hover:border-[#9cb9a4]"
                  }`}
                >
                  {platform}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
