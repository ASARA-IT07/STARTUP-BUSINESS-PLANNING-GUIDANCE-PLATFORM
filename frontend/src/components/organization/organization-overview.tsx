"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  AddTeamMemberDialog,
  type NewTeamMember,
} from "./add-team-member-dialog";
import { useOrganizationData } from "./use-organization-data";
import { OrganizationHeader } from "./organization-header";
import { OrganizationSidebar } from "./organization-sidebar";
import { RolesTable } from "./roles-table";
import type { Role, TeamMember } from "./organization-types";

export default function OrganizationOverview() {
  const {
    members,
    roles,
    createTeamMember,
    updateTeamMember,
    deleteTeamMember,
    createRole,
    updateRole,
    deleteRole,
    assignRole: assignMemberToRole,
    unassignRole,
    saving,
    error,
  } = useOrganizationData();
  const [search, setSearch] = useState("");
  const [isMemberDialogOpen, setIsMemberDialogOpen] = useState(false);
  const [isRoleDialogOpen, setIsRoleDialogOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [notice, setNotice] = useState("");

  const showUnavailableFeatureNotice = useCallback((feature: string) => {
    setNotice(`${feature} is not connected in this local screen.`);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 3200);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  async function saveMember(member: NewTeamMember): Promise<boolean> {
    const saved = editingMember
      ? await updateTeamMember(editingMember.id, member)
      : await createTeamMember(member);
    if (saved) {
      setNotice(
        editingMember
          ? `${member.name} was updated.`
          : `${member.name} was added to the team.`,
      );
      setEditingMember(null);
    }
    return saved;
  }

  async function saveRole(input: {
    title: string;
    requiredSkills: string[];
    priority: Role["priority"];
  }): Promise<boolean> {
    const saved = editingRole
      ? await updateRole(editingRole.id, input)
      : await createRole({ ...input, assignedMemberId: null });
    if (saved) {
      setNotice(
        editingRole ? `${input.title} was updated.` : `${input.title} was added.`,
      );
      setIsRoleDialogOpen(false);
      setEditingRole(null);
    }
    return saved;
  }

  async function assignRole(roleId: string, memberId: string | null) {
    const role = roles.find((item) => item.id === roleId);
    const member = members.find((item) => item.id === memberId);
    const saved =
      memberId === null
        ? await unassignRole(roleId)
        : await assignMemberToRole(roleId, memberId);
    if (saved && role) {
      setNotice(
        memberId === null
          ? `${role.title} is now unassigned.`
          : `${member?.name ?? "Team member"} was assigned to ${role.title}.`,
      );
    }
  }

  async function removeRole(role: Role) {
    if (!window.confirm(`Delete the ${role.title} role?`)) return;
    if (await deleteRole(role.id)) setNotice(`${role.title} was deleted.`);
  }

  async function removeMember(member: TeamMember) {
    if (!window.confirm(`Remove ${member.name} from this organization?`)) return;
    if (await deleteTeamMember(member.id)) {
      setNotice(`${member.name} was removed. Their roles are now unassigned.`);
    }
  }

  return (
    <div className="min-h-screen bg-[#e5ebdf] text-[#223f30]">
      <OrganizationSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />
      <OrganizationHeader
        isMenuOpen={isSidebarOpen}
        onMenuClick={() => setIsSidebarOpen((open) => !open)}
        onSearchChange={setSearch}
        onUnavailable={showUnavailableFeatureNotice}
        searchPlaceholder="Search roles and team"
        search={search}
      />
      <main className="ml-0 min-w-0 px-4 pb-8 pt-4 lg:ml-[260px] lg:px-5 lg:pt-5">
        <div className="mx-auto max-w-[1192px]">
          <RolesTable
            members={members}
            onAddMember={() => {
              setEditingMember(null);
              setIsMemberDialogOpen(true);
            }}
            onAddRole={() => {
              setEditingRole(null);
              setIsRoleDialogOpen(true);
            }}
            onAssignRole={assignRole}
            onDeleteMember={removeMember}
            onDeleteRole={removeRole}
            onEditMember={(member) => {
              setEditingMember(member);
              setIsMemberDialogOpen(true);
            }}
            onEditRole={(role) => {
              setEditingRole(role);
              setIsRoleDialogOpen(true);
            }}
            roles={roles}
            saving={saving}
            search={search}
          />
        </div>
      </main>
      {isMemberDialogOpen && (
        <AddTeamMemberDialog
          isOpen
          key={editingMember?.id ?? "new-member"}
          onClose={() => setIsMemberDialogOpen(false)}
          initialMember={editingMember}
          isSaving={saving}
          onSave={saveMember}
          saveError={error}
        />
      )}
      {isRoleDialogOpen && (
        <AddRoleDialog
          initialRole={editingRole}
          isSaving={saving}
          onClose={() => {
            setIsRoleDialogOpen(false);
            setEditingRole(null);
          }}
          onSave={saveRole}
          saveError={error}
        />
      )}
      {notice && (
        <div
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-[60] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-lg bg-[#223f30] px-4 py-3 text-center text-sm text-white shadow-lg"
          role="status"
        >
          {notice}
        </div>
      )}
    </div>
  );
}

function AddRoleDialog({
  onClose,
  onSave,
  initialRole,
  isSaving,
  saveError,
}: {
  onClose: () => void;
  onSave: (input: {
    title: string;
    requiredSkills: string[];
    priority: Role["priority"];
  }) => Promise<boolean>;
  initialRole: Role | null;
  isSaving: boolean;
  saveError: string | null;
}) {
  const [title, setTitle] = useState(initialRole?.title ?? "");
  const [requiredSkills, setRequiredSkills] = useState<string[]>(
    initialRole ? [...initialRole.requiredSkills] : [],
  );
  const [skillInput, setSkillInput] = useState("");
  const [priority, setPriority] = useState<Role["priority"]>(
    initialRole?.priority ?? "Medium",
  );
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    dialogRef.current?.focus({ preventScroll: true });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const skills = mergeRequiredSkills(requiredSkills, skillInput);
    if (!trimmedTitle || skills.length === 0) {
      setError("Enter a role title and at least one required skill.");
      return;
    }
    if (await onSave({ title: trimmedTitle, requiredSkills: skills, priority })) {
      onClose();
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/45 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="add-role-title"
        aria-modal="true"
        className="w-full max-w-[440px] rounded-[16px] bg-white p-5 shadow-2xl"
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <h2 className="text-lg font-bold text-[#305f49]" id="add-role-title">
          {initialRole ? "Edit role" : "Add role"}
        </h2>
        <form className="mt-4 space-y-4" onSubmit={submit}>
          <label className="block text-sm font-semibold text-[#223f30]">
            Role title
            <input
              autoFocus
              className="mt-1 h-10 w-full rounded-lg border border-[#cbd7d0] px-3 font-normal outline-none focus:border-[#4b7f5b] focus:ring-1 focus:ring-[#4b7f5b]"
              onChange={(event) => setTitle(event.target.value)}
              value={title}
            />
          </label>
          <fieldset>
            <legend className="block text-sm font-semibold text-[#223f30]">
              Required skills
            </legend>
            <div className="mt-1 flex min-h-[27px] flex-wrap gap-[7px]">
              {requiredSkills.map((skill, index) => (
                <span
                  className="inline-flex h-[27px] items-center gap-1 rounded-full bg-[#e1eee5] px-[11px] text-[13px] text-[#305f49]"
                  key={`${skill}-${index}`}
                >
                  {skill}
                  <button
                    aria-label={`Remove ${skill}`}
                    className="font-bold hover:text-[#8b1d1d]"
                    onClick={() =>
                      setRequiredSkills((current) =>
                        current.filter((_, skillIndex) => skillIndex !== index),
                      )
                    }
                    type="button"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <input
              aria-label="Add a required skill"
              className="mt-[7px] h-10 w-full rounded-lg border border-[#cbd7d0] px-3 font-normal outline-none focus:border-[#4b7f5b] focus:ring-1 focus:ring-[#4b7f5b]"
              onChange={(event) => setSkillInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  setRequiredSkills((current) =>
                    mergeRequiredSkills(current, skillInput),
                  );
                  setSkillInput("");
                }
              }}
              placeholder="Add a skill and press Enter"
              value={skillInput}
            />
          </fieldset>
          <label className="block text-sm font-semibold text-[#223f30]">
            Priority
            <select
              className="mt-1 h-10 w-full rounded-lg border border-[#cbd7d0] bg-white px-3 font-normal outline-none focus:border-[#4b7f5b] focus:ring-1 focus:ring-[#4b7f5b]"
              onChange={(event) =>
                setPriority(event.target.value as Role["priority"])
              }
              value={priority}
            >
              <option>Urgent</option>
              <option>Medium</option>
              <option>Low</option>
            </select>
          </label>
          {(error || saveError) && (
            <p className="text-sm text-[#8b1d1d]" role="alert">
              {error || saveError}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <button
              className="h-10 rounded-lg border border-[#cbd7d0] px-4 text-sm font-semibold text-[#305f49] hover:bg-[#f5f8f6]"
              disabled={isSaving}
              onClick={onClose}
              type="button"
            >
              Cancel
            </button>
            <button
              className="h-10 rounded-lg bg-[#4b7f5b] px-4 text-sm font-semibold text-white hover:bg-[#3f704f]"
              disabled={isSaving}
              type="submit"
            >
              {isSaving ? "Saving…" : initialRole ? "Save changes" : "Save role"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function mergeRequiredSkills(current: string[], input: string): string[] {
  return input
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean)
    .reduce(
      (skills, skill) =>
        skills.some((item) => item.toLowerCase() === skill.toLowerCase())
          ? skills
          : [...skills, skill],
      current,
    );
}
