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
import {
  mergeCreatedOrganization,
  mergeCreatedOrganizations,
  runDashboardRefresh,
  runMutationWithRefresh,
  runOrganizationCreation,
  selectionHasNotChanged,
} from "./organization-mutation";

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
  refreshError: string | null;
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
  const [dashboard, setDashboard] = useState<OrganizationDashboard | null>(
    null,
  );
  const [organizationsLoading, setOrganizationsLoading] = useState(true);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [organizationListRefreshError, setOrganizationListRefreshError] =
    useState<string | null>(null);
  const [dashboardRefreshError, setDashboardRefreshError] = useState<
    string | null
  >(null);
  const selectedOrganizationRef = useRef<number | null>(null);
  const dashboardRequestRef = useRef(0);
  const organizationListRequestRef = useRef(0);
  const selectionVersionRef = useRef(0);
  const organizationListRecoveryRef = useRef(
    new Map<number, OrganizationSummary>(),
  );

  useEffect(() => {
    let isActive = true;
    const requestId = ++organizationListRequestRef.current;
    organizationApi
      .listOrganizations()
      .then((result) => {
        if (!isActive || organizationListRequestRef.current !== requestId)
          return;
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
        if (isActive && organizationListRequestRef.current === requestId) {
          setError(messageFrom(requestError));
        }
      })
      .finally(() => {
        if (isActive && organizationListRequestRef.current === requestId) {
          setOrganizationsLoading(false);
        }
      });
    return () => {
      isActive = false;
    };
  }, []);

  const loadDashboard = useCallback(async (organizationId: number) => {
    if (selectedOrganizationRef.current !== organizationId) return;
    // Ignore stale dashboard responses after switching organizations or starting
    // a newer dashboard request.
    const requestId = ++dashboardRequestRef.current;
    setDashboardLoading(true);
    try {
      const result = await organizationApi.getDashboard(organizationId);
      if (
        selectedOrganizationRef.current === organizationId &&
        dashboardRequestRef.current === requestId
      ) {
        setDashboard(result);
        setDashboardRefreshError(null);
      }
    } catch (requestError) {
      if (
        selectedOrganizationRef.current === organizationId &&
        dashboardRequestRef.current === requestId
      ) {
        setDashboardRefreshError(messageFrom(requestError));
      }
      throw requestError;
    } finally {
      if (dashboardRequestRef.current === requestId) {
        setDashboardLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let isActive = true;
    if (organizationId === null) {
      dashboardRequestRef.current += 1;
      return;
    }

    const requestId = ++dashboardRequestRef.current;
    organizationApi
      .getDashboard(organizationId)
      .then((result) => {
        if (
          isActive &&
          selectedOrganizationRef.current === organizationId &&
          dashboardRequestRef.current === requestId
        ) {
          setDashboard(result);
          setDashboardRefreshError(null);
        }
      })
      .catch((requestError: unknown) => {
        if (
          isActive &&
          selectedOrganizationRef.current === organizationId &&
          dashboardRequestRef.current === requestId
        ) {
          setDashboardRefreshError(messageFrom(requestError));
        }
      })
      .finally(() => {
        if (isActive && dashboardRequestRef.current === requestId) {
          setDashboardLoading(false);
        }
      });
    return () => {
      isActive = false;
    };
  }, [organizationId]);

  const refresh = useCallback(async () => {
    if (organizationListRefreshError !== null) {
      setOrganizationsLoading(true);
      const requestId = ++organizationListRequestRef.current;
      const result = await runDashboardRefresh(async () => {
        let updatedOrganizations: OrganizationSummary[];
        try {
          updatedOrganizations = await organizationApi.listOrganizations();
        } catch (requestError) {
          if (organizationListRequestRef.current !== requestId) return;
          throw requestError;
        }
        if (organizationListRequestRef.current !== requestId) return;
        const recoveredOrganizations = [
          ...organizationListRecoveryRef.current.values(),
        ];
        const missingRecoveries = recoveredOrganizations.filter(
          (recoveredOrganization) =>
            !updatedOrganizations.some(
              (organization) => organization.id === recoveredOrganization.id,
            ),
        );
        for (const recoveredOrganization of recoveredOrganizations) {
          if (
            updatedOrganizations.some(
              (organization) => organization.id === recoveredOrganization.id,
            )
          ) {
            organizationListRecoveryRef.current.delete(
              recoveredOrganization.id,
            );
          }
        }
        if (missingRecoveries.length > 0) {
          setOrganizations(
            mergeCreatedOrganizations(
              updatedOrganizations,
              recoveredOrganizations,
            ),
          );
          throw new Error(
            "The refreshed organization list does not include all locally recovered organizations.",
          );
        }
        setOrganizations(updatedOrganizations);
        setOrganizationListRefreshError(null);
      });
      if (organizationListRequestRef.current === requestId) {
        if (result.status === "failed") {
          setOrganizationListRefreshError(messageFrom(result.error));
        }
        setOrganizationsLoading(false);
      }
    }

    if (dashboardRefreshError !== null && organizationId !== null) {
      await runDashboardRefresh(() => loadDashboard(organizationId));
    }
  }, [
    dashboardRefreshError,
    loadDashboard,
    organizationId,
    organizationListRefreshError,
  ]);

  const selectOrganization = useCallback(
    (organizationId: number) => {
      if (
        !organizations.some(
          (organization) => organization.id === organizationId,
        )
      ) {
        throw new Error("Select an organization from the available list.");
      }
      setDashboard(null);
      setError(null);
      setDashboardRefreshError(null);
      setDashboardLoading(organizationId !== null);
      selectionVersionRef.current += 1;
      selectedOrganizationRef.current = organizationId;
      setOrganizationId(organizationId);
      window.localStorage.setItem(
        selectedOrganizationStorageKey,
        String(organizationId),
      );
    },
    [organizations],
  );

  const runMutation = useCallback(
    async (
      operation: (organizationId: number) => Promise<void>,
    ): Promise<boolean> => {
      if (organizationId === null) {
        const message =
          "Create or select an organization before saving changes.";
        setError(message);
        return false;
      }
      setSaving(true);
      setError(null);
      try {
        const result = await runMutationWithRefresh(
          () => operation(organizationId),
          () => loadDashboard(organizationId),
        );
        if (result.status === "write-failed") {
          if (selectedOrganizationRef.current === organizationId) {
            setError(messageFrom(result.error));
          }
          return false;
        }
        return true;
      } finally {
        setSaving(false);
      }
    },
    [loadDashboard, organizationId],
  );

  const createOrganization = useCallback(
    async (input: CreateOrganizationInput): Promise<boolean> => {
      const selectionVersionAtStart = selectionVersionRef.current;
      setSaving(true);
      setError(null);
      try {
        const result = await runOrganizationCreation(
          () => organizationApi.createOrganization(input),
          async (created) => {
            const requestId = ++organizationListRequestRef.current;
            let updatedOrganizations: OrganizationSummary[];
            try {
              updatedOrganizations = await organizationApi.listOrganizations();
            } catch (requestError) {
              if (organizationListRequestRef.current !== requestId) return;
              throw requestError;
            } finally {
              if (organizationListRequestRef.current === requestId) {
                setOrganizationsLoading(false);
              }
            }
            if (organizationListRequestRef.current !== requestId) return;
            const recoveries = new Map(organizationListRecoveryRef.current);
            recoveries.set(created.id, created);
            const missingRecoveries = [...recoveries.values()].filter(
              (recoveredOrganization) =>
                !updatedOrganizations.some(
                  (organization) =>
                    organization.id === recoveredOrganization.id,
                ),
            );
            for (const recoveredOrganization of recoveries.values()) {
              if (
                updatedOrganizations.some(
                  (organization) =>
                    organization.id === recoveredOrganization.id,
                )
              ) {
                organizationListRecoveryRef.current.delete(
                  recoveredOrganization.id,
                );
              }
            }
            if (missingRecoveries.length > 0) {
              for (const recoveredOrganization of missingRecoveries) {
                organizationListRecoveryRef.current.set(
                  recoveredOrganization.id,
                  recoveredOrganization,
                );
              }
              throw new Error(
                "The refreshed organization list does not include all locally recovered organizations.",
              );
            }
            setOrganizations(updatedOrganizations);
            setOrganizationListRefreshError(null);
          },
        );

        if (result.status === "creation-failed") {
          if (
            selectionHasNotChanged(
              selectionVersionAtStart,
              selectionVersionRef.current,
            )
          ) {
            setError(messageFrom(result.error));
          }
          return false;
        }

        const created = result.organization;
        setOrganizations((current) =>
          mergeCreatedOrganization(current, created),
        );
        if (result.organizationListRefresh.status === "failed") {
          organizationListRecoveryRef.current.set(created.id, created);
          setOrganizationListRefreshError(
            messageFrom(result.organizationListRefresh.error),
          );
        }

        if (
          selectionHasNotChanged(
            selectionVersionAtStart,
            selectionVersionRef.current,
          )
        ) {
          selectionVersionRef.current += 1;
          setDashboard(null);
          setDashboardRefreshError(null);
          setDashboardLoading(true);
          selectedOrganizationRef.current = created.id;
          setOrganizationId(created.id);
          try {
            window.localStorage.setItem(
              selectedOrganizationStorageKey,
              String(created.id),
            );
          } catch {
            // The server-side creation already succeeded; persistence is optional.
          }
        }
        return true;
      } finally {
        setSaving(false);
      }
    },
    [],
  );

  const updateOrganization = useCallback(
    async (input: Partial<CreateOrganizationInput>): Promise<boolean> => {
      return runMutation(async (organizationId) => {
        const updated = await organizationApi.updateOrganization(
          organizationId,
          input,
        );
        setOrganizations((current) =>
          current.map((organization) =>
            organization.id === updated.id ? updated : organization,
          ),
        );
      });
    },
    [runMutation],
  );

  const organization =
    organizations.find((item) => item.id === organizationId) ?? null;
  const refreshError =
    [
      organizationListRefreshError &&
        `Organization list refresh failed: ${organizationListRefreshError}`,
      dashboardRefreshError &&
        `Dashboard refresh failed: ${dashboardRefreshError}`,
    ]
      .filter(Boolean)
      .join(" ") || null;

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
      refreshError,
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
      refreshError,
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
