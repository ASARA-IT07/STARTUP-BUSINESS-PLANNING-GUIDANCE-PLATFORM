export type AssistantPosition =
  | "TOP_LEFT"
  | "TOP_RIGHT"
  | "BOTTOM_LEFT"
  | "BOTTOM_RIGHT";

const POSITION_STORAGE_KEY = "asara-legal-preview:v1:assistant-position";
const POSITION_CHANGED_EVENT = "asara-legal-preview:assistant-position-changed";
const positions: AssistantPosition[] = [
  "TOP_LEFT",
  "TOP_RIGHT",
  "BOTTOM_LEFT",
  "BOTTOM_RIGHT",
];

export function subscribeToAssistantPosition(
  onStoreChange: () => void,
): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === POSITION_STORAGE_KEY || event.key === null) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(POSITION_CHANGED_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(POSITION_CHANGED_EVENT, onStoreChange);
  };
}

export function getAssistantPositionSnapshot(): string | null {
  return window.localStorage.getItem(POSITION_STORAGE_KEY);
}

export function parseAssistantPosition(
  snapshot: string | null,
): AssistantPosition {
  return positions.find((position) => position === snapshot) ?? "BOTTOM_RIGHT";
}

export function saveAssistantPosition(position: AssistantPosition): void {
  if (!positions.some((validPosition) => validPosition === position)) {
    throw new Error("The selected assistant position is unavailable.");
  }
  window.localStorage.setItem(POSITION_STORAGE_KEY, position);
  window.dispatchEvent(new Event(POSITION_CHANGED_EVENT));
}
