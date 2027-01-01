"use client";

// The line graph of one item's monthly profit and expenses.
import { useState } from "react";
import { addMonths, monthName, type ItemMonth } from "@/lib/financialModellingApi";

const LINES = [
  { key: "expenses", color: "#DC2626" },
  { key: "profit", color: "#16A34A" },
] as const;

// The graph is drawn on a 760 x 400 canvas that stretches to fit the card
const WIDTH = 760;
const HEIGHT = 400;
const LEFT = 84;
const RIGHT = 745;
const TOP = 15;
const BOTTOM = 350;

// Round amounts for the Y axis (like 0, 5000, 10000) that cover every value and zero
function getYAxisValues(amounts: number[]): number[] {
  const lowest = Math.min(0, ...amounts);
  const highest = Math.max(0, ...amounts);
  const roughStep = (highest - lowest || 1000) / 5;
  const power = 10 ** Math.floor(Math.log10(roughStep));
  const step = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= roughStep)!;
  const first = Math.floor(lowest / step);
  const last = Math.max(Math.ceil(highest / step), first + 1);
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

export default function ProjectionGraph({ months }: { months: ItemMonth[] }) {
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  // Every month from the first to the last, so a month without data leaves a gap
  const known = new Map(months.map((data) => [data.month, data]));
  const lastMonth = months[months.length - 1].month;
  const timeline = [months[0].month];
  while (timeline[timeline.length - 1] < lastMonth) {
    timeline.push(addMonths(timeline[timeline.length - 1], 1));
  }

  const yAxisValues = getYAxisValues(months.flatMap((data) => [data.expenses, data.profit]));
  const lowest = yAxisValues[0];
  const highest = yAxisValues[yAxisValues.length - 1];
  const monthWidth = (RIGHT - LEFT) / timeline.length;
  const labelEvery = Math.ceil(timeline.length / 12); // at most 12 labels

  // Convert a month and an amount into a position on the canvas
  const getX = (index: number) => LEFT + (index + 0.5) * monthWidth;
  const getY = (amount: number) =>
    BOTTOM - ((amount - lowest) / (highest - lowest)) * (BOTTOM - TOP);

  const hovered = hoveredMonth ? known.get(hoveredMonth) : undefined;
  const hoveredIndex = hovered ? timeline.indexOf(hovered.month) : -1;

  return (
    <div className="relative" onMouseLeave={() => setHoveredMonth(null)}>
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
              stroke={value === 0 ? "#9CA3AF" : "#E5E7EB"}
            />
            <text x={LEFT - 8} y={getY(value) + 4} textAnchor="end" fontSize="11" fill="#6B7280">
              {value.toLocaleString("en-US", {
                notation: highest >= 10_000_000 ? "compact" : "standard",
              })}
            </text>
          </g>
        ))}
        <text
          x={12}
          y={(TOP + BOTTOM) / 2}
          transform={`rotate(-90 12 ${(TOP + BOTTOM) / 2})`}
          textAnchor="middle"
          fontSize="12"
          fill="#1F4D3F"
        >
          LKR
        </text>

        {/* X axis: months */}
        {timeline.map(
          (month, i) =>
            i % labelEvery === 0 && (
              <text key={month} x={getX(i)} y={BOTTOM + 20} textAnchor="middle" fontSize="10" fill="#6B7280">
                {monthName(month).replace(" 20", " ")}
              </text>
            ),
        )}
        <text x={(LEFT + RIGHT) / 2} y={HEIGHT - 6} textAnchor="middle" fontSize="12" fill="#1F4D3F">
          Month
        </text>

        {/* Solid between two recorded months, dashed when either one is a forecast */}
        {LINES.map(({ key, color }) => (
          <g key={key} data-line={key}>
            {timeline.slice(1).map((month, i) => {
              const from = known.get(timeline[i]);
              const to = known.get(month);
              if (!from || !to) return null;
              const recorded = from.kind === "actual" && to.kind === "actual";
              return (
                <line
                  key={month}
                  x1={getX(i)}
                  y1={getY(from[key])}
                  x2={getX(i + 1)}
                  y2={getY(to[key])}
                  stroke={color}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={recorded ? undefined : "2 6"}
                />
              );
            })}
            {timeline.map((month, i) => {
              const data = known.get(month);
              return data?.kind === "actual" ? (
                <circle key={month} cx={getX(i)} cy={getY(data[key])} r="4" fill={color} />
              ) : null;
            })}
          </g>
        ))}

        {/* Guide line and dots for the hovered month */}
        {hovered && (
          <g>
            <line
              x1={getX(hoveredIndex)}
              x2={getX(hoveredIndex)}
              y1={TOP}
              y2={BOTTOM}
              stroke="#9CA3AF"
              strokeDasharray="4"
            />
            {LINES.map(({ key, color }) => (
              <circle key={key} cx={getX(hoveredIndex)} cy={getY(hovered[key])} r="6" fill={color} />
            ))}
          </g>
        )}

        {/* Invisible column per month, so the mouse doesn't have to touch a line */}
        {timeline.map((month, i) => (
          <rect
            key={month}
            data-month={month}
            x={getX(i) - monthWidth / 2}
            y={TOP}
            width={monthWidth}
            height={BOTTOM - TOP}
            fill="transparent"
            onMouseEnter={() => setHoveredMonth(month)}
          />
        ))}
      </svg>

      {/* Opens to the left in the second half, to stay inside the card */}
      {hovered && (
        <div
          className={`pointer-events-none absolute top-6 whitespace-nowrap rounded-xl border border-gray-200 bg-white p-3 text-[11px] shadow-md ${
            hoveredIndex < timeline.length / 2 ? "ml-3" : "-ml-3 -translate-x-full"
          }`}
          style={{ left: `${(getX(hoveredIndex) / WIDTH) * 100}%` }}
        >
          <p className="font-bold text-gray-900">
            {monthName(hovered.month)} · {hovered.kind === "actual" ? "Recorded" : "Forecast"}
          </p>
          <p className="mt-1 text-gray-600">Units: {hovered.unitsSold.toLocaleString("en-US")}</p>
          <p className="mt-1 font-medium text-red-600">
            Expenses: LKR {hovered.expenses.toLocaleString("en-US")}
          </p>
          <p className="mt-1 font-medium text-green-600">
            Profit: LKR {hovered.profit.toLocaleString("en-US")}
          </p>
        </div>
      )}
    </div>
  );
}
