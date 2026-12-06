"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  organizationApi,
  type CreateOrganizationInput,
  type OrganizationDashboard,
  type OrganizationSummary,
} from "./organization-api";
import type { EquipmentItem } from "./organization-equipment-data";
import type { Role, TeamMember } from "./organization-types";

type NewTeamMember = Omit<TeamMember, "id" | "roleCount">;
type NewRole = Omit<
  Role,
  "id" | "assignedTo" | "missingSkills" | "match" | "matchTone"
>;
type NewEquipmentItem = Omit<EquipmentItem, "id">;

type OrganizationDataContextValue = {
  organizations: OrganizationSummary[];
  organization: OrganizationSummary | null;
  organizationId: number | null;
  items: EquipmentItem[];
  members: TeamMember[];
  roles: Role[];
  gaps: OrganizationDashboard["gaps"];
  summary: OrganizationDashboard["summary"] | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  selectOrganization: (id: number) => void;
  clearError: () => void;
  refresh: () => Promise<void>;
  createOrganization: (input: CreateOrganizationInput) => Promise<boolean>;
  updateOrganization: (
    input: Partial<CreateOrganizationInput>,
  ) => Promise<boolean>;
  createTeamMember: (input: NewTeamMember) => Promise<boolean>;
  updateTeamMember: (
    id: number,
    input: Partial<NewTeamMember>,
  ) => Promise<boolean>;
  deleteTeamMember: (id: number) => Promise<boolean>;
  createRole: (input: NewRole) => Promise<boolean>;
  updateRole: (id: number, input: Partial<NewRole>) => Promise<boolean>;
  deleteRole: (id: number) => Promise<boolean>;
  assignRole: (roleId: number, memberId: number) => Promise<boolean>;
  unassignRole: (roleId: number) => Promise<boolean>;
  createEquipment: (input: NewEquipmentItem) => Promise<boolean>;
  updateEquipment: (
    id: number,
    input: Partial<NewEquipmentItem>,
  ) => Promise<boolean>;
  deleteEquipment: (id: number) => Promise<boolean>;
};

const OrganizationDataContext =
  createContext<OrganizationDataContextValue | null>(null);

const selectedOrganizationStorageKey = "asara.development.organizationId";

function messageFrom(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "The request failed. Please try again.";
}

export function OrganizationDataProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [organizationId, setOrganizationId] = useState<number | null>(null);
  const [dashboard, setDashboard] = useState<OrganizationDashboard | null>(null);
  const [organizationsLoading, setOrganizationsLoading] = useState(true);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectedOrganizationRef = useRef<number | null>(null);
  const dashboardRequestRef = useRef(0);

  useEffect(() => {
    let active = true;
    organizationApi
      .listOrganizations()
      .then((result) => {
        if (!active) return;
        setOrganizations(result);
        const savedId = window.localStorage.getItem(
          selectedOrganizationStorageKey,
        );
        const savedOrganization = result.find(
          (organization) => organization.id === Number(savedId),
        );
        const selected = savedOrganization?.id ?? result[0]?.id ?? null;
        selectedOrganizationRef.current = selected;
        setOrganizationId(selected);
        setDashboardLoading(selected !== null);
        if (selected === null) {
          window.localStorage.removeItem(selectedOrganizationStorageKey);
        } else {
          window.localStorage.setItem(
            selectedOrganizationStorageKey,
            String(selected),
          );
        }
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (active) setError(messageFrom(requestError));
      })
      .finally(() => {
        if (active) setOrganizationsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadDashboard = useCallback(async (id: number) => {
    if (selectedOrganizationRef.current !== id) return;
    const requestId = ++dashboardRequestRef.current;
    setDashboardLoading(true);
    try {
      const result = await organizationApi.getDashboard(id);
      if (
        selectedOrganizationRef.current === id &&
        dashboardRequestRef.current === requestId
      ) {
        setDashboard(result);
        setError(null);
      }
    } catch (requestError) {
      if (
        selectedOrganizationRef.current === id &&
        dashboardRequestRef.current === requestId
      ) {
        setDashboard(null);
        setError(messageFrom(requestError));
      }
      throw requestError;
    } finally {
      if (dashboardRequestRef.current === requestId) {
        setDashboardLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (organizationId === null) {
      dashboardRequestRef.current += 1;
      return;
    }

    const requestId = ++dashboardRequestRef.current;
    organizationApi
      .getDashboard(organizationId)
      .then((result) => {
        if (
          active &&
          selectedOrganizationRef.current === organizationId &&
          dashboardRequestRef.current === requestId
        ) {
          setDashboard(result);
          setError(null);
        }
      })
      .catch((requestError: unknown) => {
        if (
          active &&
          selectedOrganizationRef.current === organizationId &&
          dashboardRequestRef.current === requestId
        ) {
          setDashboard(null);
          setError(messageFrom(requestError));
        }
      })
      .finally(() => {
        if (active && dashboardRequestRef.current === requestId) {
          setDashboardLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [organizationId]);

  const refresh = useCallback(async () => {
    if (organizationId === null) return;
    await loadDashboard(organizationId);
  }, [loadDashboard, organizationId]);

  const selectOrganization = useCallback(
    (id: number) => {
      if (!organizations.some((organization) => organization.id === id)) {
        throw new Error("Select an organization from the available list.");
      }
      setDashboard(null);
      setError(null);
      setDashboardLoading(id !== null);
      selectedOrganizationRef.current = id;
      setOrganizationId(id);
      window.localStorage.setItem(selectedOrganizationStorageKey, String(id));
    },
    [organizations],
  );

  const runMutation = useCallback(
    async (operation: (id: number) => Promise<void>): Promise<boolean> => {
      if (organizationId === null) {
        const message = "Create or select an organization before saving changes.";
        setError(message);
        return false;
      }
      setSaving(true);
      setError(null);
      try {
        await operation(organizationId);
        await loadDashboard(organizationId);
        return true;
      } catch (requestError) {
        setError(messageFrom(requestError));
        return false;
      } finally {
        setSaving(false);
      }
    },
    [loadDashboard, organizationId],
  );

  const createOrganization = useCallback(
    async (input: CreateOrganizationInput): Promise<boolean> => {
      setSaving(true);
      setError(null);
      try {
        const created = await organizationApi.createOrganization(input);
        const updatedOrganizations = await organizationApi.listOrganizations();
        setOrganizations(updatedOrganizations);
        setDashboard(null);
        setDashboardLoading(true);
        selectedOrganizationRef.current = created.id;
        setOrganizationId(created.id);
        window.localStorage.setItem(
          selectedOrganizationStorageKey,
          String(created.id),
        );
        await loadDashboard(created.id);
        return true;
      } catch (requestError) {
        setError(messageFrom(requestError));
        return false;
      } finally {
        setSaving(false);
      }
    },
    [loadDashboard],
  );

  const updateOrganization = useCallback(
    async (input: Partial<CreateOrganizationInput>): Promise<boolean> => {
      return runMutation(async (id) => {
        const updated = await organizationApi.updateOrganization(id, input);
        setOrganizations((current) =>
          current.map((organization) =>
            organization.id === updated.id ? updated : organization,
          ),
        );
      });
    },
    [runMutation],
  );

  const organization = organizations.find(
    (item) => item.id === organizationId,
  ) ?? null;

  const value = useMemo<OrganizationDataContextValue>(
    () => ({
      organizations,
      organization,
      organizationId,
      items: dashboard?.equipmentItems ?? [],
      members: dashboard?.members ?? [],
      roles: dashboard?.roles ?? [],
      gaps: dashboard?.gaps ?? [],
      summary: dashboard?.summary ?? null,
      loading: organizationsLoading || dashboardLoading,
      saving,
      error,
      selectOrganization,
      clearError: () => setError(null),
      refresh,
      createOrganization,
      updateOrganization,
      createTeamMember: (input) =>
        runMutation((id) => organizationApi.createTeamMember(id, input)),
      updateTeamMember: (id, input) =>
        runMutation((organization) =>
          organizationApi.updateTeamMember(organization, id, input),
        ),
      deleteTeamMember: (id) =>
        runMutation((organization) =>
          organizationApi.deleteTeamMember(organization, id),
        ),
      createRole: (input) =>
        runMutation((id) => organizationApi.createRole(id, input)),
      updateRole: (id, input) =>
        runMutation((organization) =>
          organizationApi.updateRole(organization, id, input),
        ),
      deleteRole: (id) =>
        runMutation((organization) =>
          organizationApi.deleteRole(organization, id),
        ),
      assignRole: (roleId, memberId) =>
        runMutation((organization) =>
          organizationApi.assignRole(organization, roleId, memberId),
        ),
      unassignRole: (roleId) =>
        runMutation((organization) =>
          organizationApi.unassignRole(organization, roleId),
        ),
      createEquipment: (input) =>
        runMutation((id) => organizationApi.createEquipment(id, input)),
      updateEquipment: (id, input) =>
        runMutation((organization) =>
          organizationApi.updateEquipment(organization, id, input),
        ),
      deleteEquipment: (id) =>
        runMutation((organization) =>
          organizationApi.deleteEquipment(organization, id),
        ),
    }),
    [
      organizations,
      organization,
      organizationId,
      dashboard,
      organizationsLoading,
      dashboardLoading,
      saving,
      error,
      selectOrganization,
      refresh,
      createOrganization,
      updateOrganization,
      runMutation,
    ],
  );

  return (
    <OrganizationDataContext.Provider value={value}>
      {children}
    </OrganizationDataContext.Provider>
  );
}

export function useOrganizationData() {
  const context = useContext(OrganizationDataContext);
  if (!context) {
    throw new Error(
      "Organization data must be used inside OrganizationDataProvider.",
    );
  }
  return context;
}

export function useOrganizationEquipmentItems() {
  const { items, createEquipment, updateEquipment, deleteEquipment } =
    useOrganizationData();
  return { items, createEquipment, updateEquipment, deleteEquipment };
}
