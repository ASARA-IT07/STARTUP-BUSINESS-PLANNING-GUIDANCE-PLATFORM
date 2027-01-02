"use client";

import { useEffect, useMemo, useState } from "react";
import { OrganizationTabs } from "./organization-tabs";
import { organizationApi } from "./organization-api";
import {
  applySkillMatchSuggestions,
  findMissingRequiredSkills,
  validateSkillMatchResponse,
} from "./organization-skill-matching";
import type { Role, TeamMember } from "./organization-types";
import {
  WORKLOAD_OVERLOAD_THRESHOLD,
  WORKLOAD_PROGRESS_MAX_WIDTH,
} from "./organization-constants";

const EMPTY_SKILLS: string[] = [];

type RolesTableProps = {
  businessId: string | null;
  members: TeamMember[];
  roles: Role[];
  search: string;
  saving: boolean;
  onAddRole: () => void;
  onAddMember: () => void;
  onEditRole: (role: Role) => void;
  onDeleteRole: (role: Role) => void;
  onEditMember: (member: TeamMember) => void;
  onDeleteMember: (member: TeamMember) => void;
  onAssignRole: (roleId: string, memberId: string | null) => void;
};

function MatchBadge({
  match,
  tone,
}: {
  match: Role["match"];
  tone: Role["matchTone"];
}) {
  const styles: Record<Role["matchTone"], string> = {
    good: "bg-[#d4edd9] text-[#2d6a3f]",
    warning: "bg-[#fff1d4] text-[#885400]",
    danger: "bg-[#fbe3df] text-[#8b1d1d]",
    neutral: "bg-[#e1eee5] text-[#305f49]",
  };

  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full px-[11px] py-[4px] text-[12px] font-semibold leading-[17px] ${styles[tone]}`}
    >
      {match}
    </span>
  );
}

export function RolesTable({
  businessId,
  members,
  roles,
  search,
  saving,
  onAddRole,
  onAddMember,
  onEditRole,
  onDeleteRole,
  onEditMember,
  onDeleteMember,
  onAssignRole,
}: RolesTableProps) {
  const filteredRoles = roles.filter((role) =>
    `${role.title} ${role.requiredSkills.join(" ")} ${role.assignedTo}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  return (
    <section className="min-w-0">
      <OrganizationTabs active="Roles & Team" />
      <div className="mb-3 flex flex-col gap-2 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <h2 className="text-[18px] font-bold leading-6 text-[#223f30]">
            Roles &amp; Team
          </h2>
          <p className="mt-0.5 text-[13px] leading-4 text-[#61776a]">
            Review responsibilities, skill coverage, and team workload.
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-[10px] xl:w-auto">
          <button
            className="h-10 flex-1 rounded-[9px] border border-[#4b7f5b] bg-white px-4 text-sm font-semibold text-[#305f49] hover:bg-[#e1eee5] sm:flex-none"
            onClick={onAddMember}
            type="button"
          >
            Add team member
          </button>
          <button
            className="h-10 flex-1 rounded-[9px] bg-[#4b7f5b] px-4 text-sm font-semibold text-white hover:bg-[#3f704f] sm:flex-none"
            onClick={onAddRole}
            type="button"
          >
            Add role
          </button>
        </div>
      </div>

      <div className="grid items-start gap-[12px] xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.9fr)] xl:gap-[18px]">
        <section className="min-w-0 overflow-hidden rounded-[12px] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.1)] xl:min-h-[430px]">
          <div className="px-4 pt-3">
            <h3 className="text-[16px] font-bold leading-5 text-[#223f30]">
              Roles
            </h3>
          </div>
          <div aria-label="Roles" className="overflow-x-auto px-4 pb-4 pt-2" tabIndex={0}>
            <table className="w-full min-w-[700px] table-fixed border-collapse text-left">
              <colgroup>
                <col className="w-[23%]" />
                <col className="w-[26%]" />
                <col className="w-[15%]" />
                <col className="w-[21%]" />
                <col className="w-[15%]" />
              </colgroup>
              <thead className="bg-white text-[13px] font-bold text-[#61776a]">
                <tr className="h-[40px]">
                  <th className="pl-[9px]">Role</th>
                  <th className="pl-2">Required skills</th>
                  <th className="pl-2">Assigned to</th>
                  <th className="pl-2">Skill match</th>
                  <th className="pl-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRoles.map((role) => (
                  <tr
                    className="border-t border-[#e5ebdf] text-[13px] leading-[19px] sm:text-[14px]"
                    key={role.id}
                  >
                    <td className="break-words px-2 py-3 text-[#223f30]">
                      {role.title}
                    </td>
                    <td className="break-words px-2 py-3 text-[#61776a]">
                      {role.requiredSkills.join(", ") || "No required skills"}
                    </td>
                    <td className="break-words px-2 py-3 text-[#223f30]">
                      {role.assignedTo}
                    </td>
                    <td className="px-2 py-3">
                      <MatchBadge match={role.match} tone={role.matchTone} />
                    </td>
                    <td className="px-2 py-3">
                      <div className="flex flex-wrap gap-1">
                        <button
                          className="rounded px-1.5 py-1 text-[11px] font-semibold text-[#305f49] hover:bg-[#e1eee5] disabled:opacity-50"
                          disabled={saving}
                          onClick={() => onEditRole(role)}
                          type="button"
                        >
                          Edit
                        </button>
                        <button
                          className="rounded px-1.5 py-1 text-[11px] font-semibold text-[#8b1d1d] hover:bg-[#fbe3df] disabled:opacity-50"
                          disabled={saving}
                          onClick={() => onDeleteRole(role)}
                          type="button"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredRoles.length === 0 && (
                  <tr>
                    <td
                      className="h-16 px-2 text-sm text-[#61776a]"
                      colSpan={5}
                    >
                      {roles.length === 0
                        ? "No roles have been added yet."
                        : "No roles match your search."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid gap-3">
          <WorkloadPanel
            members={members}
            onDeleteMember={onDeleteMember}
            onEditMember={onEditMember}
            saving={saving}
            search={search}
          />
          <AssignmentPanel
            businessId={businessId}
            members={members}
            onAssignRole={onAssignRole}
            roles={roles}
            saving={saving}
          />
        </div>
      </div>
    </section>
  );
}

function WorkloadPanel({
  members,
  saving,
  onEditMember,
  onDeleteMember,
  search,
}: {
  members: TeamMember[];
  saving: boolean;
  onEditMember: (member: TeamMember) => void;
  onDeleteMember: (member: TeamMember) => void;
  search: string;
}) {
  const filteredMembers = members.filter((member) =>
    `${member.name} ${member.roleCount} ${member.skills.join(" ")} ${member.employmentType}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  return (
    <section className="rounded-[12px] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.1)] xl:min-h-[190px]">
      <h3 className="text-[16px] font-bold leading-5 text-[#223f30]">
        Team workload
      </h3>
      <div className="mt-3 space-y-3">
        {filteredMembers.map((member) => (
          <div className="space-y-[1px]" key={member.id}>
            <div className="flex items-center justify-between gap-3 text-[15px] leading-6 text-[#223f30]">
              <span className="min-w-0 break-words">
                {member.name} ·{" "}
                {member.roleCount === 0
                  ? "no role yet"
                  : `${member.roleCount} ${
                      member.roleCount === 1 ? "role" : "roles"
                    }`}
              </span>
              <span
                className={`shrink-0 ${
                  member.workload > WORKLOAD_OVERLOAD_THRESHOLD
                    ? "text-[#b0272a]"
                    : ""
                }`}
              >
                {member.workload}%
              </span>
            </div>
            <div className="flex gap-2">
              <button
                className="text-[11px] font-semibold text-[#305f49] hover:underline disabled:opacity-50"
                disabled={saving}
                onClick={() => onEditMember(member)}
                type="button"
              >
                Edit member
              </button>
              <button
                className="text-[11px] font-semibold text-[#8b1d1d] hover:underline disabled:opacity-50"
                disabled={saving}
                onClick={() => onDeleteMember(member)}
                type="button"
              >
                Remove
              </button>
            </div>
            <div
              aria-label={`${member.name} workload ${member.workload}%`}
              className="h-[7px] overflow-hidden rounded-full bg-[#e5ebdf]"
              role="img"
            >
              <div
                className={`h-full rounded-full ${
                  member.workload > WORKLOAD_OVERLOAD_THRESHOLD
                    ? "bg-[#d93224]"
                    : "bg-[#4b7f5b]"
                }`}
                style={{
                  width: `${Math.min(member.workload, WORKLOAD_PROGRESS_MAX_WIDTH)}%`,
                }}
              />
            </div>
            <p className="break-words text-xs text-[#61776a]">
              {member.skills.length > 0
                ? member.skills.join(", ")
                : "No skills added"}
            </p>
            <p className="text-xs text-[#61776a]">
              {member.employmentType}
            </p>
          </div>
        ))}
        {filteredMembers.length === 0 && (
          <p className="pt-4 text-sm text-[#61776a]">
            No team members match your search.
          </p>
        )}
      </div>
    </section>
  );
}

function AssignmentPanel({
  businessId,
  members,
  roles,
  saving,
  onAssignRole,
}: {
  businessId: string | null;
  members: TeamMember[];
  roles: Role[];
  saving: boolean;
  onAssignRole: (roleId: string, memberId: string | null) => void;
}) {
  const [roleId, setRoleId] = useState("");
  const [memberId, setMemberId] = useState("");
  const selectedRole = roles.find((role) => role.id === roleId) ?? roles[0];
  const selectedMember =
    members.find((member) => member.id === memberId) ?? members[0];
  const selectedRoleId = selectedRole?.id;
  const selectedMemberId = selectedMember?.id;
  const requiredSkills = selectedRole?.requiredSkills ?? EMPTY_SKILLS;
  const selectedMemberSkills = selectedMember?.skills ?? EMPTY_SKILLS;
  const deterministicMissingSkills = useMemo(
    () => findMissingRequiredSkills(requiredSkills, selectedMemberSkills),
    [requiredSkills, selectedMemberSkills],
  );
  const memberSkillsSnapshot = JSON.stringify(
    [...selectedMemberSkills].map((skill) => skill.trim()).sort(),
  );
  const requiredSkillsSnapshot = JSON.stringify(
    [...requiredSkills].map((skill) => skill.trim()).sort(),
  );
  const skillMatchKey = JSON.stringify([
    businessId,
    selectedRoleId,
    selectedMemberId,
    memberSkillsSnapshot,
    requiredSkillsSnapshot,
  ]);
  const shouldRequestSkillMatches =
    Boolean(businessId && selectedRoleId && selectedMemberId) &&
    deterministicMissingSkills.length > 0;
  const [skillMatchResult, setSkillMatchResult] = useState<{
    key: string;
    suggestions: ReturnType<typeof validateSkillMatchResponse>;
    error: string | null;
  } | null>(null);
  const currentSkillMatchResult =
    skillMatchResult?.key === skillMatchKey ? skillMatchResult : null;
  const skillMatchSuggestions =
    currentSkillMatchResult?.suggestions ?? [];
  const skillMatchError = currentSkillMatchResult?.error ?? null;
  const isCheckingSkillMatches =
    shouldRequestSkillMatches && currentSkillMatchResult === null;

  useEffect(() => {
    if (
      !businessId ||
      !selectedRoleId ||
      !selectedMemberId ||
      !shouldRequestSkillMatches
    ) {
      return;
    }

    const controller = new AbortController();
    let current = true;
    organizationApi
      .matchRoleSkills(
        businessId,
        selectedRoleId,
        selectedMemberId,
        controller.signal,
      )
      .then((response) => {
        if (!current) return;
        setSkillMatchResult({
          key: skillMatchKey,
          suggestions: validateSkillMatchResponse(
            response,
            selectedMemberSkills,
            deterministicMissingSkills,
          ),
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (!current || controller.signal.aborted) return;
        setSkillMatchResult({
          key: skillMatchKey,
          suggestions: [],
          error:
            error instanceof Error
            ? error.message
            : "The skill-match request failed.",
        });
      });

    return () => {
      current = false;
      controller.abort();
    };
  }, [
    businessId,
    selectedRoleId,
    selectedMemberId,
    shouldRequestSkillMatches,
    skillMatchKey,
    selectedMemberSkills,
    deterministicMissingSkills,
  ]);

  const missingSkills = applySkillMatchSuggestions(
    deterministicMissingSkills,
    skillMatchSuggestions,
  );

  return (
    <section className="rounded-[12px] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.1)]">
      <h3 className="text-[16px] font-bold leading-5 text-[#223f30]">
        Assign member to role
      </h3>
      {roles.length > 0 && members.length > 0 ? (
        <>
          <label className="mt-4 block text-sm font-semibold text-[#405a4b]">
            Role
            <select
              className="mt-1 h-10 w-full rounded-lg border border-[#cbd7d0] bg-white px-3 text-sm font-normal text-[#223f30] focus:border-[#4b7f5b] focus:outline-none focus:ring-1 focus:ring-[#4b7f5b]"
              onChange={(event) => setRoleId(event.target.value)}
              value={selectedRole?.id ?? ""}
            >
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.title}
                  {role.assignedMemberId === null
                    ? " · Unassigned"
                    : ` · ${role.assignedTo}`}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-sm font-semibold text-[#405a4b]">
            Team member
            <select
              className="mt-1 h-10 w-full rounded-lg border border-[#cbd7d0] bg-white px-3 text-sm font-normal text-[#223f30] focus:border-[#4b7f5b] focus:outline-none focus:ring-1 focus:ring-[#4b7f5b]"
              onChange={(event) => setMemberId(event.target.value)}
              value={selectedMember?.id ?? ""}
            >
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          </label>
          <div
            className={`mt-3 rounded-[9px] px-3 py-2 text-sm leading-5 ${
              missingSkills.length === 0
                ? "bg-[#e1eee5] text-[#305f49]"
                : "bg-[#fff1d4] text-[#674200]"
            }`}
          >
            {missingSkills.length === 0
              ? "All required skills are covered."
              : `Missing skills: ${missingSkills.join(", ")}.`}
          </div>
          {isCheckingSkillMatches && (
            <p aria-live="polite" className="mt-2 text-xs text-[#61776a]">
              Checking for equivalent skill names…
            </p>
          )}
          {skillMatchError && (
            <p className="mt-2 text-xs text-[#8b1d1d]" role="status">
              AI matching is unavailable; showing exact skill matches.{" "}
              {skillMatchError}
            </p>
          )}
          <p className="mt-2 text-xs leading-5 text-[#61776a]">
            Current workload: {selectedMember?.workload ?? 0}%. Role hours have
            not been estimated.
          </p>
        </>
      ) : (
        <p className="mt-4 rounded-lg bg-[#e1eee5] px-3 py-3 text-sm text-[#305f49]">
          {members.length === 0
            ? "Add a team member before assigning a role."
            : "All roles are assigned."}
        </p>
      )}
      <button
        className="mt-4 h-10 rounded-[9px] bg-[#4b7f5b] px-4 text-sm font-semibold text-white hover:bg-[#3f704f] disabled:cursor-not-allowed disabled:opacity-50"
        disabled={!selectedRole || !selectedMember || saving}
        onClick={() => {
          if (selectedRole && selectedMember) {
            onAssignRole(selectedRole.id, selectedMember.id);
          }
        }}
        type="button"
      >
        {saving ? "Saving…" : "Save assignment"}
      </button>
      {selectedRole?.assignedMemberId !== null && selectedRole && (
        <button
          className="ml-2 mt-4 h-10 rounded-[9px] border border-[#91af9a] bg-white px-4 text-sm font-semibold text-[#305f49] hover:bg-[#e1eee5] disabled:opacity-50"
          disabled={saving}
          onClick={() => onAssignRole(selectedRole.id, null)}
          type="button"
        >
          Unassign
        </button>
      )}
    </section>
  );
}
