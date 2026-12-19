"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Checkbox, Select } from "@/components/ui/fields";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { useBusiness } from "@/context/BusinessContext";
import { ASSISTANT_DOWN_KEY, USER_KEY, USERS } from "@/config/features";
import { useReviewSetting } from "@/context/review-setting";
import { createSessionStore } from "@/context/session-store";
import { SCENARIO_KEY, SCENARIOS } from "@/services/mock/scenario";
import { ROLE_LABELS, ROLES } from "@/types/auth";

const useStoredScenario = createSessionStore(SCENARIO_KEY, "normal");

const useStoredDown = createSessionStore(ASSISTANT_DOWN_KEY, "off");

const useStoredPerson = createSessionStore(USER_KEY, USERS[0].value);

// Starts the demo again from the sample data.
function resetDemo() {
  for (const key of Object.keys(window.sessionStorage)) {
    if (key.startsWith("legal.demo.")) window.sessionStorage.removeItem(key);
  }
  window.location.reload();
}

// Testing tool only: it is not sign-in and is not shown in production.
export function DevSwitcher() {
  const { roles, setRoles } = useAuth();
  const { business, businesses, selectBusiness } = useBusiness();
  const router = useRouter();
  const toast = useToast();
  const client = useQueryClient();
  const [scenario, setScenario] = useStoredScenario();
  const [down, setDown] = useStoredDown();
  const [person, setPerson] = useStoredPerson();
  const { reviewOn, setValue: setReview } = useReviewSetting();

  return (
    <details className="print:hidden border-b border-dashed border-amber-600 px-4 py-2 text-sm sm:px-8">
      <summary className="cursor-pointer font-semibold text-amber-700">
        Test settings (development only)
      </summary>
      <div className="mt-2 flex flex-wrap items-start gap-6 pb-2">
        <fieldset>
          <legend className="font-semibold text-heading">Roles</legend>
          {ROLES.map((role) => (
            <Checkbox
              key={role}
              label={ROLE_LABELS[role]}
              checked={roles.includes(role)}
              onChange={(event) =>
                setRoles(
                  event.target.checked
                    ? [...roles, role]
                    : roles.filter((item) => item !== role),
                )
              }
            />
          ))}
        </fieldset>
        <div className="w-40">
          <Select
            label="Signed in as"
            value={person}
            options={USERS}
            onChange={(event) => {
              setPerson(event.target.value);
              // Everything, also the list of businesses.
              void client.resetQueries();
            }}
          />
        </div>
        <div className="w-60" hidden={businesses.length === 0}>
          <Select
            label="Business"
            value={business.businessId}
            options={businesses.map((item) => ({
              value: item.businessId,
              label: item.name,
            }))}
            onChange={(event) => {
              const next = businesses.find(
                (item) => item.businessId === event.target.value,
              );
              if (!next) return;
              selectBusiness(next.businessId);
              router.push("/legal");
              toast(`Switched to ${next.name}`);
            }}
          />
        </div>
        <div className="w-40">
          <Select
            label="Demo answers"
            value={scenario}
            options={SCENARIOS.map((item) => ({ value: item, label: item }))}
            onChange={(event) => {
              setScenario(event.target.value);
              void client.resetQueries({ queryKey: ["legal"] });
            }}
          />
        </div>
        <Checkbox
          label="Evidence review on (resets demo data)"
          checked={reviewOn}
          onChange={(event) => {
            setReview(event.target.checked ? "on" : "off");
            resetDemo();
          }}
        />
        <Checkbox
          label="Assistant unavailable"
          checked={down === "on"}
          onChange={(event) => setDown(event.target.checked ? "on" : "off")}
        />
        <Button variant="secondary" onClick={resetDemo}>
          Reset demo data
        </Button>
      </div>
    </details>
  );
}
