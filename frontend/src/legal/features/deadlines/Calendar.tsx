"use client";

import { useState } from "react";
import { Button } from "@/legal/components/ui/Button";
import { addMonths, monthDays } from "@/legal/features/deadlines/rules";
import type { Deadline } from "@/legal/types/deadline";

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// A month grid. Choosing a day shows its deadlines underneath.
export function Calendar({
  deadlines,
  today,
  renderItem,
}: {
  deadlines: Deadline[];
  today: string;
  renderItem: (deadline: Deadline) => React.ReactNode;
}) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const [chosen, setChosen] = useState(today);
  const on = (day: string) => deadlines.filter((d) => d.dueDate === day);
  const show = (next: string) => {
    setMonth(next);
    setChosen(next === today.slice(0, 7) ? today : `${next}-01`);
  };
  const name = new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Button variant="secondary" onClick={() => show(addMonths(month, -1))}>
          Previous
        </Button>
        <h3 aria-live="polite" className="font-bold text-heading">
          {name}
        </h3>
        <Button variant="secondary" onClick={() => show(addMonths(month, 1))}>
          Next
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-sm">
        {WEEK.map((day) => (
          <span key={day} className="text-xs font-semibold text-muted">
            {day}
          </span>
        ))}
        {monthDays(month).map((day, index) => {
          if (!day) return <span key={`blank-${index}`} />;
          const count = on(day).length;
          return (
            <button
              key={day}
              type="button"
              aria-pressed={day === chosen}
              aria-label={`${day}, ${count} ${count === 1 ? "deadline" : "deadlines"}`}
              onClick={() => setChosen(day)}
              className={`flex min-h-12 flex-col items-center justify-center rounded-lg border ${day === chosen ? "border-brand bg-tint" : "border-line-soft bg-card"} ${day === today ? "font-bold text-brand" : ""}`}
            >
              {Number(day.slice(8))}
              {count > 0 && (
                <span className="rounded-full bg-brand px-1.5 text-xs text-white">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <h4 className="text-sm font-bold text-heading">On {chosen}</h4>
      {on(chosen).length === 0 ? (
        <p className="text-sm text-muted">Nothing due.</p>
      ) : (
        <ul className="space-y-2">{on(chosen).map(renderItem)}</ul>
      )}
    </div>
  );
}
