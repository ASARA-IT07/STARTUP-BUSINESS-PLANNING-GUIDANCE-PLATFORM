import type { UserRole } from "@/types/auth";

const previewRoleOptions: Array<{ value: UserRole; label: string }> = [
  { value: "BUSINESS_OWNER", label: "Business owner" },
  { value: "CONTENT_CURATOR", label: "Content curator" },
  { value: "ADMINISTRATOR", label: "Administrator" },
];

export function PreviewRoleControl({
  role,
  error,
  onChange,
}: {
  role: UserRole;
  error: string;
  onChange: (role: UserRole) => void;
}) {
  return (
    <div className="preview-role-control">
      <label htmlFor="preview-role">View as</label>
      <select
        id="preview-role"
        onChange={(event) => {
          const option = previewRoleOptions.find(
            (item) => item.value === event.target.value,
          );
          if (option) {
            onChange(option.value);
          }
        }}
        value={role}
      >
        {previewRoleOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <p>
        Changes the local view only; it does not sign in or change account
        permissions.
      </p>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
