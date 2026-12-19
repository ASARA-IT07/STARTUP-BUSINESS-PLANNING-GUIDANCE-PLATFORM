// Fields every stored record has. Dates are ISO strings, as an API would send them.
export interface Entity {
  id: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  isDemo: boolean;
}

export interface BusinessOwned extends Entity {
  businessId: string;
}

export interface Citation {
  sourceId: string;
  versionId: string;
  provisionId: string;
  label: string;
}
