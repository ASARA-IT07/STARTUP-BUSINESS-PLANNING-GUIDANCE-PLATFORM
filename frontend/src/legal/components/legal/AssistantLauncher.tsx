"use client";

import { MessageCircle } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useRef } from "react";
import { OWNER_TABS } from "@/legal/config/navigation";
import { useAuth } from "@/legal/context/AuthContext";
import { createSessionStore } from "@/legal/context/session-store";

// Distance from the right and bottom edges, as "right,bottom".
const usePosition = createSessionStore("legal.launcher", "24,24");
const SIZE = 56;
const STEP = 24;

const clamp = (value: number, max: number) =>
  Math.min(Math.max(value, 8), Math.max(8, max - SIZE - 8));

export function AssistantLauncher() {
  const pathname = usePathname();
  const router = useRouter();
  const { hasAnyRole } = useAuth();
  const [stored, setStored] = usePosition();
  const [right, bottom] = stored.split(",").map(Number);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const dragged = useRef(false);

  const ownerPage =
    pathname === "/legal" ||
    pathname === "/legal/templates" ||
    OWNER_TABS.slice(1).some((t) => pathname.startsWith(t.href));
  if (
    !hasAnyRole(["OWNER"]) ||
    !ownerPage ||
    pathname.startsWith("/legal/assistant")
  )
    return null;

  const move = (nextRight: number, nextBottom: number) =>
    setStored(
      `${clamp(nextRight, window.innerWidth)},${clamp(nextBottom, window.innerHeight)}`,
    );
  // A requirement page is passed on, so the question can refer to it.
  const requirement = pathname.match(/^\/legal\/checklist\/([^/]+)$/)?.[1];

  return (
    <button
      type="button"
      aria-label="Open the legal assistant (arrow keys move this button)"
      className="fixed z-20 flex touch-none items-center justify-center rounded-full bg-brand text-white shadow-lg hover:bg-brand-hover print:hidden"
      style={{
        width: SIZE,
        height: SIZE,
        right: `min(${right}px, calc(100vw - ${SIZE + 8}px))`,
        bottom: `min(${bottom}px, calc(100dvh - ${SIZE + 8}px))`,
      }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, moved: false };
        dragged.current = false;
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        if (!start) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        // Small movements are still a click.
        if (!start.moved && Math.hypot(dx, dy) < 6) return;
        drag.current = { x: event.clientX, y: event.clientY, moved: true };
        dragged.current = true;
        move(right - dx, bottom - dy);
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
      onKeyDown={(event) => {
        const steps: Record<string, [number, number]> = {
          ArrowLeft: [STEP, 0],
          ArrowRight: [-STEP, 0],
          ArrowUp: [0, STEP],
          ArrowDown: [0, -STEP],
        };
        const step = steps[event.key];
        if (!step) return;
        event.preventDefault();
        move(right + step[0], bottom + step[1]);
      }}
      onClick={() => {
        if (dragged.current) {
          dragged.current = false;
          return;
        }
        router.push(
          requirement
            ? `/legal/assistant?requirement=${requirement}`
            : "/legal/assistant",
        );
      }}
    >
      <MessageCircle size={26} aria-hidden="true" />
    </button>
  );
}
