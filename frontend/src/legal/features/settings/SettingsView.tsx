"use client";

import { Card } from "@/legal/components/ui/Card";
import { KeyValueList } from "@/legal/components/ui/data";
import { Toggle } from "@/legal/components/ui/fields";
import { PageHeader } from "@/legal/components/ui/layout";
import { USER_KEY, USERS } from "@/legal/config/features";
import { useAuth } from "@/legal/context/AuthContext";
import { usePreferences } from "@/legal/context/preferences";
import { createSessionStore } from "@/legal/context/session-store";
import { TEXT_SIZES, THEMES } from "@/legal/lib/preferences";
import type { Role } from "@/legal/types/auth";

const useStoredPerson = createSessionStore(USER_KEY, USERS[0].value);

const ROLE_NAMES: Record<Role, string> = {
  OWNER: "Business owner",
  CURATOR: "Content curator",
  ADMIN: "System Administrator",
};
const LABELS = {
  light: "Light",
  dark: "Dark",
  system: "System",
  normal: "Normal",
  large: "Large",
};

// A row of radio buttons, so arrow keys move between the choices.
function Choice<T extends keyof typeof LABELS>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option}
            className="flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold has-checked:border-brand has-checked:bg-tint"
          >
            <input
              type="radio"
              name={name}
              className="accent-brand"
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {LABELS[option]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SettingsView() {
  const [preferences, change] = usePreferences();
  const { roles } = useAuth();
  const [person] = useStoredPerson();

  return (
    <>
      <PageHeader
        title="Legal settings"
        description="For the Legal pages only. Saved in this browser."
      />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Card title="Appearance">
          <Choice
            legend="Theme"
            name="theme"
            options={THEMES}
            value={preferences.theme}
            onChange={(theme) => change({ theme })}
          />
          <p className="mt-3 text-sm text-muted">System follows your device.</p>
        </Card>
        <Card title="Text size">
          <Choice
            legend="Text size"
            name="text-size"
            options={TEXT_SIZES}
            value={preferences.textSize}
            onChange={(textSize) => change({ textSize })}
          />
        </Card>
        <Card title="Motion">
          <Toggle
            label="Reduce motion"
            checked={preferences.reduceMotion}
            onChange={(reduceMotion) => change({ reduceMotion })}
          />
          <p className="mt-3 text-sm text-muted">
            Turns off movement and fading.
          </p>
        </Card>
        <Card title="Notifications">
          <div className="flex flex-col items-start gap-3">
            <Toggle
              label="Deadline reminders"
              checked={preferences.deadlineReminders}
              onChange={(deadlineReminders) => change({ deadlineReminders })}
            />
            <Toggle
              label="Review updates"
              checked={preferences.reviewUpdates}
              onChange={(reviewUpdates) => change({ reviewUpdates })}
            />
          </div>
          <p className="mt-3 text-sm text-muted">
            Preview setting: your choice is saved, but it does not change which
            notifications you get yet.
          </p>
        </Card>
        <Card title="Legal test account">
          <KeyValueList
            items={[
              {
                label: "Demo person",
                value:
                  USERS.find((user) => user.value === person)?.label ??
                  USERS[0].label,
              },
              {
                label: "Role",
                value:
                  roles.map((role) => ROLE_NAMES[role]).join(", ") || "None",
              },
            ]}
          />
          <p className="mt-3 text-sm text-muted">
            The demo details the Legal server uses until it can check your Nova
            login. Your real account is under Settings in the menu.
          </p>
        </Card>
      </div>
    </>
  );
}
