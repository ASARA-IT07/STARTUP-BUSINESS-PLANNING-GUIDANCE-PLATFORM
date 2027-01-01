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
  type OrganizationDashboard,
  type OwnedBusiness,
} from "./organization-api";
import type { EquipmentItem } from "./organization-equipment-data";
import type { Role, TeamMember } from "./organization-types";
import {
  runDashboardRefresh,
  runMutationWithRefresh,
} from "./organization-mutation";

type NewTeamMember = Omit<TeamMember, "id" | "roleCount">;
type NewRole = Omit<
  Role,
  "id" | "assignedTo" | "missingSkills" | "match" | "matchTone"
>;
type NewEquipmentItem = Omit<EquipmentItem, "id">;

type OrganizationDataContextValue = {
  business: OwnedBusiness | null;
  businessId: string | null;
  items: EquipmentItem[];
  members: TeamMember[];
  roles: Role[];
  gaps: OrganizationDashboard["gaps"];
  summary: OrganizationDashboard["summary"] | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  refreshError: string | null;
  clearError: () => void;
  refresh: () => Promise<void>;
  createTeamMember: (input: NewTeamMember) => Promise<boolean>;
  updateTeamMember: (
    id: string,
    input: Partial<NewTeamMember>,
  ) => Promise<boolean>;
  deleteTeamMember: (id: string) => Promise<boolean>;
  createRole: (input: NewRole) => Promise<boolean>;
  updateRole: (id: string, input: Partial<NewRole>) => Promise<boolean>;
  deleteRole: (id: string) => Promise<boolean>;
  assignRole: (roleId: string, memberId: string) => Promise<boolean>;
  unassignRole: (roleId: string) => Promise<boolean>;
  createEquipment: (input: NewEquipmentItem) => Promise<boolean>;
  updateEquipment: (
    id: string,
    input: Partial<NewEquipmentItem>,
  ) => Promise<boolean>;
  deleteEquipment: (id: string) => Promise<boolean>;
};

const OrganizationDataContext =
  createContext<OrganizationDataContextValue | null>(null);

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
  const [business, setBusiness] = useState<OwnedBusiness | null>(null);
  const [businessLoading, setBusinessLoading] = useState(true);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboard, setDashboard] = useState<OrganizationDashboard | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const dashboardRequestRef = useRef(0);
  const businessId = business?.businessId ?? null;

  useEffect(() => {
    let active = true;
    organizationApi
      .listBusinesses()
      .then((businesses) => {
        if (!active) return;
        const current = businesses[0] ?? null;
        setBusiness(current);
        if (!current) {
          setError("Create a business profile before using organization planning.");
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(messageFrom(requestError));
      })
      .finally(() => {
        if (active) setBusinessLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadDashboard = useCallback(async (currentBusinessId: string) => {
    const requestId = ++dashboardRequestRef.current;
    setDashboardLoading(true);
    try {
      const result = await organizationApi.getDashboard(currentBusinessId);
      if (dashboardRequestRef.current === requestId) {
        setDashboard(result);
        setRefreshError(null);
      }
    } catch (requestError) {
      if (dashboardRequestRef.current === requestId) {
        setRefreshError(messageFrom(requestError));
      }
      throw requestError;
    } finally {
      if (dashboardRequestRef.current === requestId) {
        setDashboardLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!businessId) {
      setDashboard(null);
      return;
    }
    let active = true;
    const requestId = ++dashboardRequestRef.current;
    setDashboardLoading(true);
    organizationApi
      .getDashboard(businessId)
      .then((result) => {
        if (active && dashboardRequestRef.current === requestId) {
          setDashboard(result);
          setRefreshError(null);
        }
      })
      .catch((requestError: unknown) => {
        if (active && dashboardRequestRef.current === requestId) {
          setRefreshError(messageFrom(requestError));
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
  }, [businessId]);

  const refresh = useCallback(async () => {
    if (!businessId) {
      setBusinessLoading(true);
      try {
        const businesses = await organizationApi.listBusinesses();
        setBusiness(businesses[0] ?? null);
        setError(
          businesses.length === 0
            ? "Create a business profile before using organization planning."
            : null,
        );
      } catch (requestError) {
        setError(messageFrom(requestError));
      } finally {
        setBusinessLoading(false);
      }
      return;
    }
    const result = await runDashboardRefresh(() =>
      loadDashboard(businessId),
    );
    if (result.status === "failed") {
      setRefreshError(messageFrom(result.error));
    }
  }, [businessId, loadDashboard]);

  const runMutation = useCallback(
    async (operation: (id: string) => Promise<void>): Promise<boolean> => {
      if (!businessId) {
        setError("A business profile is required before saving changes.");
        return false;
      }
      setSaving(true);
      setError(null);
      try {
        const result = await runMutationWithRefresh(
          () => operation(businessId),
          () => loadDashboard(businessId),
        );
        if (result.status === "write-failed") {
          setError(messageFrom(result.error));
          return false;
        }
        if (result.status === "refresh-failed") {
          setRefreshError(messageFrom(result.error));
        }
        return true;
      } finally {
        setSaving(false);
      }
    },
    [businessId, loadDashboard],
  );

  const value = useMemo<OrganizationDataContextValue>(
    () => ({
      business,
      businessId,
      items: dashboard?.equipmentItems ?? [],
      members: dashboard?.members ?? [],
      roles: dashboard?.roles ?? [],
      gaps: dashboard?.gaps ?? [],
      summary: dashboard?.summary ?? null,
      loading: businessLoading || dashboardLoading,
      saving,
      error,
      refreshError,
      clearError: () => setError(null),
      refresh,
      createTeamMember: (input) =>
        runMutation((id) => organizationApi.createTeamMember(id, input)),
      updateTeamMember: (id, input) =>
        runMutation((business) =>
          organizationApi.updateTeamMember(business, id, input),
        ),
      deleteTeamMember: (id) =>
        runMutation((business) =>
          organizationApi.deleteTeamMember(business, id),
        ),
      createRole: (input) =>
        runMutation((id) => organizationApi.createRole(id, input)),
      updateRole: (id, input) =>
        runMutation((business) => organizationApi.updateRole(business, id, input)),
      deleteRole: (id) =>
        runMutation((business) => organizationApi.deleteRole(business, id)),
      assignRole: (roleId, memberId) =>
        runMutation((business) =>
          organizationApi.assignRole(business, roleId, memberId),
        ),
      unassignRole: (roleId) =>
        runMutation((business) =>
          organizationApi.unassignRole(business, roleId),
        ),
      createEquipment: (input) =>
        runMutation((id) => organizationApi.createEquipment(id, input)),
      updateEquipment: (id, input) =>
        runMutation((business) =>
          organizationApi.updateEquipment(business, id, input),
        ),
      deleteEquipment: (id) =>
        runMutation((business) =>
          organizationApi.deleteEquipment(business, id),
        ),
    }),
    [
      business,
      businessId,
      dashboard,
      businessLoading,
      dashboardLoading,
      saving,
      error,
      refreshError,
      refresh,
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
