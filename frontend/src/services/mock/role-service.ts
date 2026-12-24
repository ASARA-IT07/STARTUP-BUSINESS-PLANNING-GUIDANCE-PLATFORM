import type { UserRole } from "@/types/auth";

const ROLE_STORAGE_KEY = "asara-legal-preview:v1:preview-role";
const ROLE_CHANGED_EVENT = "asara-legal-preview:role-changed";

const roleOptions: UserRole[] = [
  "BUSINESS_OWNER",
  "CONTENT_CURATOR",
  "ADMINISTRATOR",
];

export function subscribeToPreviewRole(onStoreChange: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === ROLE_STORAGE_KEY || event.key === null) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(ROLE_CHANGED_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(ROLE_CHANGED_EVENT, onStoreChange);
  };
}

export function getPreviewRoleSnapshot(): string | null {
  return window.localStorage.getItem(ROLE_STORAGE_KEY);
}

export function parsePreviewRole(snapshot: string | null): {
  role: UserRole;
  error: string;
} {
  if (snapshot === null) {
    return { role: "BUSINESS_OWNER", error: "" };
  }
  const role = roleOptions.find((option) => option === snapshot);
  if (role) {
    return { role, error: "" };
  }
  return {
    role: "BUSINESS_OWNER",
    error: "Saved workspace role is invalid. Business owner view restored.",
  };
}

export function savePreviewRole(role: UserRole): void {
  if (!roleOptions.some((option) => option === role)) {
    throw new Error("Select a valid workspace role.");
  }
  window.localStorage.setItem(ROLE_STORAGE_KEY, role);
  window.dispatchEvent(new Event(ROLE_CHANGED_EVENT));
}
