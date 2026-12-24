"use client";

import React from "react";

interface VisionMissionSectionProps {
  vision: string;
  setVision: (val: string) => void;
  mission: string;
  setMission: (val: string) => void;
  readOnly?: boolean;
}

export default function VisionMissionSection({
  vision,
  setVision,
  mission,
  setMission,
  readOnly = false,
}: VisionMissionSectionProps) {
  const MAX_CHARS = 500;

  return (
    <section className="w-full">
      <div className="mb-5 sm:mb-7">
        <p className="text-[18px] font-bold leading-6 text-[#173d2c] sm:text-[23px] sm:leading-8">Describe the future you want for your business and how you will get there.</p>
      </div>

      <div className="grid gap-5 md:grid-cols-2 md:gap-8">
        <div className="flex flex-col gap-2">
          <label htmlFor="marketing-vision" className="text-[15px] font-bold text-[#20392d] sm:text-[16px]">Vision</label>
          <p className="text-[13px] leading-5 text-[#53665b]">Where do you see your business in the future?</p>
          <div className="relative mt-1">
            <textarea
              id="marketing-vision"
              disabled={readOnly}
              value={vision}
              onChange={(event) => setVision(event.target.value.slice(0, MAX_CHARS))}
              placeholder="e.g. To become a trusted, customer-focused business serving customers across Sri Lanka."
              rows={4}
              className="min-h-[104px] w-full resize-none rounded-xl border border-[#cbd7d0] bg-white p-3.5 text-[14px] leading-6 text-[#283630] outline-none transition focus:border-[#2f6b4f] focus:ring-2 focus:ring-[#dcecdf] disabled:bg-gray-50 disabled:text-gray-600 sm:min-h-[132px] sm:p-4 sm:text-[15px]"
            />
            <div className="mt-1.5 flex justify-end"><span className="text-[11px] text-[#65766c]">{vision.length}/{MAX_CHARS}</span></div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="marketing-mission" className="text-[15px] font-bold text-[#20392d] sm:text-[16px]">Mission</label>
          <p className="text-[13px] leading-5 text-[#53665b]">What will you do to achieve this vision?</p>
          <div className="relative mt-1">
            <textarea
              id="marketing-mission"
              disabled={readOnly}
              value={mission}
              onChange={(event) => setMission(event.target.value.slice(0, MAX_CHARS))}
              placeholder="e.g. Deliver reliable products and service while building lasting customer relationships."
              rows={4}
              className="min-h-[104px] w-full resize-none rounded-xl border border-[#cbd7d0] bg-white p-3.5 text-[14px] leading-6 text-[#283630] outline-none transition focus:border-[#2f6b4f] focus:ring-2 focus:ring-[#dcecdf] disabled:bg-gray-50 disabled:text-gray-600 sm:min-h-[132px] sm:p-4 sm:text-[15px]"
            />
            <div className="mt-1.5 flex justify-end"><span className="text-[11px] text-[#65766c]">{mission.length}/{MAX_CHARS}</span></div>
          </div>
        </div>
      </div>
    </section>
  );
}
