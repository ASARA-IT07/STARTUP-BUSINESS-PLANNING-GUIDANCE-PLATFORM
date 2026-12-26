export type DashboardRefreshResult =
  { status: "refreshed" } | { status: "failed"; error: unknown };

export type MutationRefreshResult =
  | { status: "write-failed"; error: unknown }
  | { status: "saved" }
  | { status: "refresh-failed"; error: unknown };

export type OrganizationCreationResult<T> =
  | { status: "creation-failed"; error: unknown }
  | {
      status: "created";
      organization: T;
      organizationListRefresh: DashboardRefreshResult;
    };

export async function runDashboardRefresh(
  refresh: () => Promise<void>,
): Promise<DashboardRefreshResult> {
  try {
    await refresh();
    return { status: "refreshed" };
  } catch (error) {
    return { status: "failed", error };
  }
}

export async function runMutationWithRefresh(
  write: () => Promise<void>,
  refresh: () => Promise<void>,
): Promise<MutationRefreshResult> {
  try {
    await write();
  } catch (error) {
    return { status: "write-failed", error };
  }

  const refreshResult = await runDashboardRefresh(refresh);
  return refreshResult.status === "failed"
    ? { status: "refresh-failed", error: refreshResult.error }
    : { status: "saved" };
}

export async function runOrganizationCreation<T>(
  create: () => Promise<T>,
  refreshOrganizationList: (created: T) => Promise<void>,
): Promise<OrganizationCreationResult<T>> {
  let organization: T;
  try {
    organization = await create();
  } catch (error) {
    return { status: "creation-failed", error };
  }

  const organizationListRefresh = await runDashboardRefresh(() =>
    refreshOrganizationList(organization),
  );
  return { status: "created", organization, organizationListRefresh };
}

export function mergeCreatedOrganization<T extends { id: number }>(
  organizations: T[],
  created: T,
): T[] {
  const listedOrganization = organizations.find(
    (organization) => organization.id === created.id,
  );
  return [
    ...organizations.filter((organization) => organization.id !== created.id),
    listedOrganization ?? created,
  ];
}

export function mergeCreatedOrganizations<T extends { id: number }>(
  organizations: T[],
  created: T[],
): T[] {
  return created.reduce(
    (current, organization) => mergeCreatedOrganization(current, organization),
    organizations,
  );
}

export function selectionHasNotChanged(
  selectionVersionAtStart: number,
  currentSelectionVersion: number,
): boolean {
  return selectionVersionAtStart === currentSelectionVersion;
}
