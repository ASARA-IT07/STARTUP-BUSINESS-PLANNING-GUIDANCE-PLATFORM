"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Select } from "@/legal/components/ui/fields";
import { USER_KEY, USERS } from "@/legal/config/features";
import { useAuth } from "@/legal/context/AuthContext";
import { useBusiness } from "@/legal/context/BusinessContext";
import { createSessionStore } from "@/legal/context/session-store";
import type { Role } from "@/legal/types/auth";

const useStoredPerson = createSessionStore(USER_KEY, USERS[0].value);

interface Account {
  value: string;
  label: string;
  person: string;
  roles: Role[];
  home: string;
}

const account = (
  value: string,
  label: string,
  roles: Role[],
  home: string,
  person = USERS[0].value,
): Account => ({ value, label, roles, home, person });

const ACCOUNTS: Account[] = [
  account("owner", "Business owner", ["OWNER"], "/legal"),
  account(
    "owner-2",
    "Second business owner",
    ["OWNER"],
    "/legal",
    USERS[1].value,
  ),
  account("curator", "Content curator", ["CURATOR"], "/legal/curator"),
  account("admin", "System Administrator", ["ADMIN"], "/legal/review"),
  account(
    "both",
    "Curator and administrator",
    ["CURATOR", "ADMIN"],
    "/legal/curator",
  ),
];

// The Docker demo's stand-in for a login. It is not security.
export function DemoSignIn() {
  const { roles, setRoles } = useAuth();
  const { business, businesses, selectBusiness } = useBusiness();
  const [person, setPerson] = useStoredPerson();
  const client = useQueryClient();
  const router = useRouter();

  const current = ACCOUNTS.find(
    (item) =>
      item.roles.join() === roles.join() &&
      (!roles.includes("OWNER") || item.person === person),
  );

  const signIn = (value: string) => {
    const next = ACCOUNTS.find((item) => item.value === value);
    if (!next) return;
    setPerson(next.person);
    setRoles(next.roles);
    // Everything, also the list of businesses: it belongs to the last person.
    void client.resetQueries();
    router.push(next.home);
  };

  return (
    <div className="print:hidden flex flex-wrap items-end gap-4 border-b border-dashed border-amber-600 px-4 py-2 text-sm sm:px-8">
      <p className="font-semibold text-amber-700">
        Legal test sign-in: your Nova login stays the same
      </p>
      <div className="w-60">
        <Select
          label="Signed in as"
          value={current?.value ?? "owner"}
          options={ACCOUNTS}
          onChange={(event) => signIn(event.target.value)}
        />
      </div>
      {businesses.length > 1 && (
        <div className="w-60">
          <Select
            label="Business"
            value={business.businessId}
            options={businesses.map((item) => ({
              value: item.businessId,
              label: item.name,
            }))}
            onChange={(event) => {
              selectBusiness(event.target.value);
              router.push("/legal");
            }}
          />
        </div>
      )}
    </div>
  );
}
