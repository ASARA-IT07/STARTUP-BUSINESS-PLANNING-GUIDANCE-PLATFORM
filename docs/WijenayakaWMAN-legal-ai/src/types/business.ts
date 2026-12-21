export type BusinessType =
  | "SOLE_PROPRIETORSHIP"
  | "PARTNERSHIP"
  | "PRIVATE_COMPANY"
  | "PUBLIC_COMPANY"
  | "OTHER";

export type RegistrationStatus =
  | "REGISTERED"
  | "IN_PROGRESS"
  | "NOT_REGISTERED"
  | "NOT_SURE";

export type BusinessProfile = {
  businessId?: string;
  businessName: string;
  businessType: BusinessType | "";
  registrationStatus: RegistrationStatus | "";
  registrationNumber: string;
  addressLine: string;
  city: string;
  region: string;
  country: string;
  activities: string;
  industry: string;
  employeeCount: number | null;
  startDate: string;
  updatedAt: string | null;
};

export type BusinessProfileFieldErrors = Partial<
  Record<keyof BusinessProfile, string>
>;

export const emptyBusinessProfile: BusinessProfile = {
  businessName: "",
  businessType: "",
  registrationStatus: "",
  registrationNumber: "",
  addressLine: "",
  city: "",
  region: "",
  country: "",
  activities: "",
  industry: "",
  employeeCount: null,
  startDate: "",
  updatedAt: null,
};
