"use client";

import {
  useState,
  useSyncExternalStore,
  cloneElement,
  type FormEvent,
  type ReactElement,
} from "react";
import { AlertCircle, Check, Save, ShieldAlert } from "lucide-react";
import {
  getBusinessProfileSnapshot,
  parseBusinessProfileSnapshot,
  saveBusinessProfile,
  subscribeToBusinessProfile,
} from "@/services/mock/profile-service";
import { runRequirementAssessment } from "@/services/mock/requirement-assessment-service";
import { seedDemonstrationDeadline } from "@/services/mock/deadline-service";
import {
  getPreviewRoleSnapshot,
  parsePreviewRole,
  subscribeToPreviewRole,
} from "@/services/mock/role-service";
import {
  getProfileCompletion,
  validateBusinessProfile,
} from "@/services/validation/business-profile";
import {
  type BusinessProfile,
  type BusinessProfileFieldErrors,
} from "@/types/business";

const businessTypes = [
  ["SOLE_PROPRIETORSHIP", "Sole proprietorship"],
  ["PARTNERSHIP", "Partnership"],
  ["PRIVATE_COMPANY", "Private company"],
  ["PUBLIC_COMPANY", "Public company"],
  ["OTHER", "Other"],
] as const;

const registrationStatuses = [
  ["REGISTERED", "Registered"],
  ["IN_PROGRESS", "Registration in progress"],
  ["NOT_REGISTERED", "Not registered"],
  ["NOT_SURE", "Not sure"],
] as const;

export function BusinessProfileForm() {
  const roleSnapshot = useSyncExternalStore(
    subscribeToPreviewRole,
    getPreviewRoleSnapshot,
    () => null,
  );
  const { role, error: roleError } = parsePreviewRole(roleSnapshot);
  const snapshot = useSyncExternalStore(
    subscribeToBusinessProfile,
    getBusinessProfileSnapshot,
    () => null,
  );
  const initial = parseBusinessProfileSnapshot(snapshot);

  if (roleError) {
    return (
      <section className="content-card checklist-empty" role="alert">
        <ShieldAlert aria-hidden="true" size={25} />
        <h3>Saved information needs attention</h3>
        <p>{roleError}</p>
      </section>
    );
  }

  if (role !== "BUSINESS_OWNER") {
    return (
      <section className="content-card checklist-empty">
        <ShieldAlert aria-hidden="true" size={25} />
        <h3>Business Profile is available in the owner view</h3>
        <p>
          Choose Business owner in the role selector to view or edit profile
          information.
        </p>
      </section>
    );
  }

  return (
    <BusinessProfileEditor
      initialProfile={initial.profile}
      initialStorageError={initial.error}
      key={snapshot ?? "empty-profile"}
    />
  );
}

type BusinessProfileEditorProps = {
  initialProfile: BusinessProfile;
  initialStorageError: string;
};

function BusinessProfileEditor({
  initialProfile,
  initialStorageError,
}: BusinessProfileEditorProps) {
  const [profile, setProfile] = useState<BusinessProfile>(initialProfile);
  const [errors, setErrors] = useState<BusinessProfileFieldErrors>({});
  const [storageError, setStorageError] = useState(initialStorageError);
  const [saved, setSaved] = useState(false);

  function updateField<Key extends keyof BusinessProfile>(
    key: Key,
    value: BusinessProfile[Key],
  ) {
    setProfile((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setSaved(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateBusinessProfile(profile);
    setErrors(nextErrors);
    setSaved(false);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    let profileWasSaved = false;
    try {
      const savedProfile = saveBusinessProfile(profile);
      setProfile(savedProfile);
      profileWasSaved = true;
      if (savedProfile.businessType) {
        runRequirementAssessment(savedProfile.businessType);
        seedDemonstrationDeadline(savedProfile);
      }
      setStorageError("");
      setSaved(true);
    } catch (error) {
      setStorageError(
        error instanceof Error
          ? profileWasSaved
            ? `Profile saved, but checklist items could not be refreshed: ${error.message}`
            : error.message
          : profileWasSaved
            ? "Profile saved, but checklist items could not be refreshed."
            : "The profile could not be saved in this browser.",
      );
    }
  }

  const completion = getProfileCompletion(profile);

  return (
    <div className="profile-layout">
      <form className="content-card profile-form" onSubmit={handleSubmit} noValidate>
        <div className="profile-form-heading">
          <div>
            <h3 className="content-card-title">Business details</h3>
            <p className="form-section-copy">
              Complete the required fields before saving your profile.
            </p>
          </div>
          <div
            aria-label={`${completion}% of required profile fields filled`}
            className="profile-completion"
          >
            <span>{completion}%</span>
            <small>profile details</small>
          </div>
        </div>

        {storageError && (
          <div className="form-alert form-alert-error" role="alert">
            <AlertCircle aria-hidden="true" size={17} />
            <span>{storageError}</span>
          </div>
        )}
        {saved && (
          <div className="form-alert form-alert-success" role="status">
            <Check aria-hidden="true" size={17} />
            <span>
              Profile saved. Review your checklist and preparation plan for
              updates.
            </span>
          </div>
        )}

        <div className="form-grid">
          <Field
            error={errors.businessName}
            id="businessName"
            label="Business name"
            required
          >
            <input
              autoComplete="organization"
              id="businessName"
              onChange={(event) => updateField("businessName", event.target.value)}
              value={profile.businessName}
            />
          </Field>

          <Field
            error={errors.businessType}
            id="businessType"
            label="Business structure"
            required
          >
            <select
              id="businessType"
              onChange={(event) =>
                updateField(
                  "businessType",
                  event.target.value as BusinessProfile["businessType"],
                )
              }
              value={profile.businessType}
            >
              <option value="">Select a structure</option>
              {businessTypes.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>

          <Field
            error={errors.registrationStatus}
            id="registrationStatus"
            label="Registration status"
            required
          >
            <select
              id="registrationStatus"
              onChange={(event) =>
                updateField(
                  "registrationStatus",
                  event.target.value as BusinessProfile["registrationStatus"],
                )
              }
              value={profile.registrationStatus}
            >
              <option value="">Select a status</option>
              {registrationStatuses.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>

          <Field
            error={errors.registrationNumber}
            hint={
              profile.registrationStatus === "REGISTERED"
                ? "Required when the business is registered."
                : "Optional unless you selected Registered."
            }
            id="registrationNumber"
            label="Registration number"
            required={profile.registrationStatus === "REGISTERED"}
          >
            <input
              id="registrationNumber"
              onChange={(event) =>
                updateField("registrationNumber", event.target.value)
              }
              value={profile.registrationNumber}
            />
          </Field>

          <Field
            className="form-field-wide"
            error={errors.addressLine}
            id="addressLine"
            label="Main business address"
            required
          >
            <input
              autoComplete="street-address"
              id="addressLine"
              onChange={(event) => updateField("addressLine", event.target.value)}
              value={profile.addressLine}
            />
          </Field>

          <Field error={errors.city} id="city" label="Town or city" required>
            <input
              autoComplete="address-level2"
              id="city"
              onChange={(event) => updateField("city", event.target.value)}
              value={profile.city}
            />
          </Field>

          <Field
            error={errors.region}
            id="region"
            label="Province, state, or region"
            required
          >
            <input
              autoComplete="address-level1"
              id="region"
              onChange={(event) => updateField("region", event.target.value)}
              value={profile.region}
            />
          </Field>

          <Field error={errors.country} id="country" label="Country" required>
            <input
              autoComplete="country-name"
              id="country"
              onChange={(event) => updateField("country", event.target.value)}
              value={profile.country}
            />
          </Field>

          <Field
            error={errors.employeeCount}
            id="employeeCount"
            label="Number of employees"
            required
          >
            <input
              id="employeeCount"
              min="0"
              onChange={(event) =>
                updateField(
                  "employeeCount",
                  event.target.value === "" ? null : Number(event.target.value),
                )
              }
              type="number"
              value={profile.employeeCount ?? ""}
            />
          </Field>

          <Field
            className="form-field-wide"
            error={errors.activities}
            id="activities"
            label="Main goods or services"
            required
          >
            <textarea
              id="activities"
              onChange={(event) => updateField("activities", event.target.value)}
              rows={3}
              value={profile.activities}
            />
          </Field>

          <Field
            error={errors.industry}
            id="industry"
            label="Industry"
            required
          >
            <input
              id="industry"
              onChange={(event) => updateField("industry", event.target.value)}
              value={profile.industry}
            />
          </Field>

          <Field
            error={errors.startDate}
            hint="Optional. This is profile information, not a legal deadline."
            id="startDate"
            label="Business start date"
          >
            <input
              id="startDate"
              onChange={(event) => updateField("startDate", event.target.value)}
              type="date"
              value={profile.startDate}
            />
          </Field>
        </div>

        <div className="profile-form-footer">
          <p>Saved in this browser only. Avoid sensitive personal information.</p>
          <button className="primary-button" type="submit">
            <Save aria-hidden="true" size={16} />
            Save profile
          </button>
        </div>
      </form>

      <aside className="profile-notice" aria-labelledby="profile-notice-title">
        <h3 id="profile-notice-title">Profile details</h3>
        <p>
          These details help organize your checklist and preparation steps.
          Confirm legal decisions with official sources or a qualified adviser.
        </p>
      </aside>
    </div>
  );
}

type FieldProps = {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactElement<{
    "aria-invalid"?: boolean;
    "aria-describedby"?: string;
  }>;
};

function Field({
  id,
  label,
  required = false,
  hint,
  error,
  className = "",
  children,
}: FieldProps) {
  return (
    <div className={`form-field ${className}`}>
      <label htmlFor={id}>
        {label}
        {required && <span className="required-mark"> *</span>}
      </label>
      {cloneElement(children, {
        "aria-invalid": Boolean(error),
        "aria-describedby":
          [
            error ? `${id}-error` : "",
            hint ? `${id}-hint` : "",
          ]
            .filter(Boolean)
            .join(" ") || undefined,
      })}
      {hint && (
        <span className="form-hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
      {error && (
        <span className="form-error" id={`${id}-error`} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
