export const MIN_WEEKLY_CAPACITY_HOURS = 1;
export const MAX_WEEKLY_CAPACITY_HOURS = 168;
export const DEFAULT_WEEKLY_CAPACITY_HOURS = 40;
export const WORKLOAD_OVERLOAD_THRESHOLD = 100;
export const WORKLOAD_PROGRESS_MAX_WIDTH = 100;
export const DEFAULT_CURRENCY = 'LKR';
export const DEFAULT_EQUIPMENT_QUANTITY = 1;

export const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract'] as const;
export const ROLE_PRIORITIES = ['Urgent', 'Medium', 'Low'] as const;
export const EQUIPMENT_CATEGORIES = [
  'Sales',
  'Operations',
  'Marketing',
  'Finance',
] as const;
export const EQUIPMENT_STATUSES = ['Missing', 'Owned'] as const;
