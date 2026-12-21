"use client";

import {
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
} from "react";
import { Sparkles } from "lucide-react";
import { AssistantChatPanel } from "@/components/layout/assistant-chat-panel";
import {
  getAssistantPositionSnapshot,
  parseAssistantPosition,
  saveAssistantPosition,
  subscribeToAssistantPosition,
  type AssistantPosition,
} from "@/services/mock/assistant-position-service";

export function AssistantLauncher() {
  const snapshot = useSyncExternalStore(
    subscribeToAssistantPosition,
    getAssistantPositionSnapshot,
    () => null,
  );
  const position = parseAssistantPosition(snapshot);
  const pointerOrigin = useRef<{ x: number; y: number } | null>(null);
  const didDrag = useRef(false);
  const [positionError, setPositionError] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (!pointerOrigin.current) {
      return;
    }
    const distance = Math.hypot(
      event.clientX - pointerOrigin.current.x,
      event.clientY - pointerOrigin.current.y,
    );
    if (distance > 8) {
      didDrag.current = true;
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLButtonElement>) {
    if (pointerOrigin.current && didDrag.current) {
      const top = event.clientY < window.innerHeight / 2;
      const left = event.clientX < window.innerWidth / 2;
      const nextPosition: AssistantPosition = top
        ? left
          ? "TOP_LEFT"
          : "TOP_RIGHT"
        : left
          ? "BOTTOM_LEFT"
          : "BOTTOM_RIGHT";
      try {
        saveAssistantPosition(nextPosition);
        setPositionError("");
      } catch (error) {
        setPositionError(
          error instanceof Error
            ? error.message
            : "The assistant position could not be saved.",
        );
      }
    }
    pointerOrigin.current = null;
    window.setTimeout(() => {
      didDrag.current = false;
    }, 0);
  }

  return (
    <>
      <AssistantChatPanel
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onMinimize={() => setIsOpen(false)}
        position={position}
      />
      <button
        aria-controls="assistant-widget-panel"
        aria-expanded={isOpen}
        aria-label={`${isOpen ? "Minimize" : "Open"} ASARA Legal Assistant. Drag to move.`}
        className={`assistant-fab assistant-position-${position.toLowerCase().replace("_", "-")}`}
        onClick={() => {
          if (didDrag.current) {
            return;
          }
          setIsOpen((open) => !open);
        }}
        onPointerCancel={() => {
          pointerOrigin.current = null;
          didDrag.current = false;
        }}
        onPointerDown={(event) => {
          pointerOrigin.current = { x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        title={`${isOpen ? "Minimize" : "Open"} assistant — drag to move`}
        type="button"
      >
        <Sparkles aria-hidden="true" size={21} strokeWidth={1.8} />
      </button>
      <span aria-live="polite" className="visually-hidden" role="status">
        {positionError}
      </span>
    </>
  );
}
