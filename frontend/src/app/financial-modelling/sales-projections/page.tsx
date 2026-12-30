"use client";

import { useState } from "react";
import Sidebar from "@/components/sidebar/Sidebar";
import TopNavbar from "@/components/TopNavbar";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

// sample data (change asap), amounts in LKR
const monthlyData = [
  { month: "Jan", expenses: 62000, profit: 18000 },
  { month: "Feb", expenses: 58000, profit: 24000 },
  { month: "Mar", expenses: 65000, profit: 31000 },
  { month: "Apr", expenses: 72000, profit: 27000 },
  { month: "May", expenses: 68000, profit: 38000 },
  { month: "Jun", expenses: 74000, profit: 45000 },
  { month: "Jul", expenses: 70000, profit: 52000 },
  { month: "Aug", expenses: 78000, profit: 49000 },
  { month: "Sep", expenses: 75000, profit: 58000 },
  { month: "Oct", expenses: 82000, profit: 66000 },
  { month: "Nov", expenses: 80000, profit: 74000 },
  { month: "Dec", expenses: 88000, profit: 85000 },
];

const EXPENSES_COLOR = "#DC2626";
const PROFIT_COLOR = "#16A34A";

// The graph is drawn on a 1000 x 400 canvas that stretches to fit the card
const WIDTH = 1000;
const HEIGHT = 400;
const LEFT = 80;
const RIGHT = 970;
const TOP = 20;
const BOTTOM = 350;

const yAxisValues = [0, 20000, 40000, 60000, 80000, 100000, 120000];
const MAX_VALUE = 120000;
const MONTH_WIDTH = (RIGHT - LEFT) / (monthlyData.length - 1);

// Convert a month and an amount into a position on the canvas
const getX = (index: number) => LEFT + index * MONTH_WIDTH;
const getY = (amount: number) =>
  BOTTOM - (amount / MAX_VALUE) * (BOTTOM - TOP);

const getLinePoints = (key: "expenses" | "profit") =>
  monthlyData.map((data, i) => `${getX(i)},${getY(data[key])}`).join(" ");

export default function SalesProjectionsPage() {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const hovered = hoveredIndex === null ? null : monthlyData[hoveredIndex];

  return (
    <div className="flex min-h-screen">
      <Sidebar />

      <div className="flex-1 bg-[#F4F7F2]">
        <TopNavbar title="Financial Modelling" />

        <main className="min-h-screen bg-[#f0f4ec] px-5 py-6 text-gray-800">
          <header className="flex items-start justify-between">
            <div>
              <h1 className="text-[26px] font-bold text-[#1f4d36]">
                Sales Projections
              </h1>
              <p className="mt-1 text-[12px] text-gray-600">
                See how your profit and expenses change each month.
              </p>
            </div>

            <Link
              href="/financial-modelling/pricing-sales-assumptions"
              className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-[11px] font-medium text-gray-800"
            >
              <ArrowLeft size={12} />
              Back to Pricing
            </Link>
          </header>

          <div className="mt-5 rounded-xl border border-gray-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[13px] font-bold text-[#1f4d36]">
                Monthly Profit & Expenses
              </h2>

              <div className="flex gap-5 text-[11px] text-gray-600">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-green-600" />
                  Profit
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-red-600" />
                  Expenses
                </span>
              </div>
            </div>

            <div
              className="relative"
              onMouseLeave={() => setHoveredIndex(null)}
            >
              <svg
                viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                className="w-full"
                role="img"
                aria-label="Line graph of monthly profit and expenses in LKR"
              >
                {/* Y axis: amounts in LKR */}
                {yAxisValues.map((value) => (
                  <g key={value}>
                    <line
                      x1={LEFT}
                      x2={RIGHT}
                      y1={getY(value)}
                      y2={getY(value)}
                      stroke="#E5E7EB"
                    />
                    <text
                      x={LEFT - 12}
                      y={getY(value) + 4}
                      textAnchor="end"
                      fontSize="12"
                      fill="#6B7280"
                    >
                      {value.toLocaleString("en-US")}
                    </text>
                  </g>
                ))}
                <text
                  x={16}
                  y={(TOP + BOTTOM) / 2}
                  transform={`rotate(-90 16 ${(TOP + BOTTOM) / 2})`}
                  textAnchor="middle"
                  fontSize="13"
                  fill="#1F4D3F"
                >
                  LKR
                </text>

                {/* X axis is months of the year */}
                {monthlyData.map((data, i) => (
                  <text
                    key={data.month}
                    x={getX(i)}
                    y={BOTTOM + 22}
                    textAnchor="middle"
                    fontSize="12"
                    fill="#6B7280"
                  >
                    {data.month}
                  </text>
                ))}
                <text
                  x={(LEFT + RIGHT) / 2}
                  y={HEIGHT - 5}
                  textAnchor="middle"
                  fontSize="13"
                  fill="#1F4D3F"
                >
                  Month
                </text>

                <polyline
                  points={getLinePoints("expenses")}
                  fill="none"
                  stroke={EXPENSES_COLOR}
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <polyline
                  points={getLinePoints("profit")}
                  fill="none"
                  stroke={PROFIT_COLOR}
                  strokeWidth="3"
                  strokeLinejoin="round"
                />

                {/* This will guide line and dots for the hovered month */}
                {hoveredIndex !== null && hovered && (
                  <g>
                    <line
                      x1={getX(hoveredIndex)}
                      x2={getX(hoveredIndex)}
                      y1={TOP}
                      y2={BOTTOM}
                      stroke="#9CA3AF"
                      strokeDasharray="4"
                    />
                    <circle
                      cx={getX(hoveredIndex)}
                      cy={getY(hovered.expenses)}
                      r="6"
                      fill={EXPENSES_COLOR}
                    />
                    <circle
                      cx={getX(hoveredIndex)}
                      cy={getY(hovered.profit)}
                      r="6"
                      fill={PROFIT_COLOR}
                    />
                  </g>
                )}

                {/* Invisible column per month, so the mouse doesn't have to touch a line */}
                {monthlyData.map((data, i) => (
                  <rect
                    key={data.month}
                    x={getX(i) - MONTH_WIDTH / 2}
                    y={TOP}
                    width={MONTH_WIDTH}
                    height={BOTTOM - TOP}
                    fill="transparent"
                    onMouseEnter={() => setHoveredIndex(i)}
                  />
                ))}
              </svg>

              {/* Opens to the left in the second half of the year, to stay inside the card */}
              {hoveredIndex !== null && hovered && (
                <div
                  className={`pointer-events-none absolute top-6 whitespace-nowrap rounded-xl border border-gray-200 bg-white p-3 text-[11px] shadow-md ${
                    hoveredIndex < monthlyData.length / 2
                      ? "ml-3"
                      : "-ml-3 -translate-x-full"
                  }`}
                  style={{ left: `${(getX(hoveredIndex) / WIDTH) * 100}%` }}
                >
                  <p className="font-medium text-red-600">
                    Expenses: LKR {hovered.expenses.toLocaleString("en-US")}
                  </p>
                  <p className="mt-1 font-medium text-green-600">
                    Profit: LKR {hovered.profit.toLocaleString("en-US")}
                  </p>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
