import type {
  BusinessProfile,
  BusinessProfileFieldErrors,
} from "@/types/business";

export function validateBusinessProfile(
  profile: BusinessProfile,
): BusinessProfileFieldErrors {
  const errors: BusinessProfileFieldErrors = {};

  if (!profile.businessName.trim()) {
    errors.businessName = "Enter the name you use for this business.";
  }
  if (!profile.businessType) {
    errors.businessType = "Choose the business structure that best fits.";
  }
  if (!profile.registrationStatus) {
    errors.registrationStatus = "Choose a registration status.";
  }
  if (
    profile.registrationStatus === "REGISTERED" &&
    !profile.registrationNumber.trim()
  ) {
    errors.registrationNumber =
      "Enter the registration number, or choose another status.";
  }
  if (!profile.addressLine.trim()) {
    errors.addressLine = "Enter the main business address.";
  }
  if (!profile.city.trim()) {
    errors.city = "Enter the town or city.";
  }
  if (!profile.region.trim()) {
    errors.region = "Enter the province, state, or region.";
  }
  if (!profile.country.trim()) {
    errors.country = "Enter the country where the business operates.";
  }
  if (!profile.activities.trim()) {
    errors.activities = "Describe the main goods or services.";
  }
  if (!profile.industry.trim()) {
    errors.industry = "Enter the industry that best describes the business.";
  }
  if (
    profile.employeeCount === null ||
    !Number.isInteger(profile.employeeCount) ||
    profile.employeeCount < 0
  ) {
    errors.employeeCount = "Enter a whole number of 0 or more.";
  }

  if (profile.startDate && !isValidIsoDate(profile.startDate)) {
    errors.startDate = "Enter a valid calendar date.";
  }

  return errors;
}

export function getProfileCompletion(profile: BusinessProfile): number {
  const requiredValues: unknown[] = [
    profile.businessName.trim(),
    profile.businessType,
    profile.registrationStatus,
    profile.addressLine.trim(),
    profile.city.trim(),
    profile.region.trim(),
    profile.country.trim(),
    profile.activities.trim(),
    profile.industry.trim(),
    profile.employeeCount,
  ];
  const completed = requiredValues.filter(
    (value) => value !== "" && value !== null,
  ).length;

  return Math.round((completed / requiredValues.length) * 100);
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}
