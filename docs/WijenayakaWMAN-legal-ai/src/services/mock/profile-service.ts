import { emptyBusinessProfile, type BusinessProfile } from "@/types/business";
import {
  isRecord,
  isString,
  readPreviewValue,
  writePreviewValue,
} from "@/services/mock/browser-store";

const PROFILE_KEY = "business-profile";
const STORAGE_KEY = `asara-legal-preview:v1:${PROFILE_KEY}`;
const BUSINESS_TYPES = new Set([
  "SOLE_PROPRIETORSHIP",
  "PARTNERSHIP",
  "PRIVATE_COMPANY",
  "PUBLIC_COMPANY",
  "OTHER",
]);
const REGISTRATION_STATUSES = new Set([
  "REGISTERED",
  "IN_PROGRESS",
  "NOT_REGISTERED",
  "NOT_SURE",
]);

function isBusinessProfile(value: unknown): value is BusinessProfile {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isString(value.businessName) &&
    (value.businessId === undefined || isString(value.businessId)) &&
    (value.businessType === "" ||
      (isString(value.businessType) && BUSINESS_TYPES.has(value.businessType))) &&
    (value.registrationStatus === "" ||
      (isString(value.registrationStatus) &&
        REGISTRATION_STATUSES.has(value.registrationStatus))) &&
    isString(value.registrationNumber) &&
    isString(value.addressLine) &&
    isString(value.city) &&
    isString(value.region) &&
    isString(value.country) &&
    isString(value.activities) &&
    isString(value.industry) &&
    (value.employeeCount === null ||
      (typeof value.employeeCount === "number" &&
        Number.isInteger(value.employeeCount) &&
        value.employeeCount >= 0)) &&
    isString(value.startDate) &&
    (value.startDate === "" || isValidIsoDate(value.startDate)) &&
    (isString(value.updatedAt) || value.updatedAt === null)
  );
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function subscribeToBusinessProfile(
  onStoreChange: () => void,
): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => window.removeEventListener("storage", handleStorage);
}

export function getBusinessProfileSnapshot(): string | null {
  return window.localStorage.getItem(STORAGE_KEY);
}

export function parseBusinessProfileSnapshot(snapshot: string | null): {
  profile: BusinessProfile;
  error: string;
} {
  if (snapshot === null) {
    return { profile: emptyBusinessProfile, error: "" };
  }

  try {
    const value: unknown = JSON.parse(snapshot);
    if (!isBusinessProfile(value)) {
      return {
        profile: emptyBusinessProfile,
        error: "Saved profile data has an invalid shape and needs to be cleared.",
      };
    }
    return { profile: value, error: "" };
  } catch {
    return {
      profile: emptyBusinessProfile,
      error: "Saved profile data is invalid JSON and needs to be cleared.",
    };
  }
}

export function getBusinessProfile(): BusinessProfile {
  return readPreviewValue(
    PROFILE_KEY,
    isBusinessProfile,
    emptyBusinessProfile,
  );
}

export function saveBusinessProfile(
  profile: BusinessProfile,
): BusinessProfile {
  const savedProfile: BusinessProfile = {
    ...profile,
    businessId: profile.businessId || crypto.randomUUID(),
    updatedAt: new Date().toISOString(),
  };
  writePreviewValue(PROFILE_KEY, savedProfile);
  return savedProfile;
}
