const STORAGE_PREFIX = "asara-legal-preview:v1:";

export function readPreviewValue<T>(
  key: string,
  isValue: (value: unknown) => value is T,
  fallback: T,
): T {
  const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
  if (raw === null) {
    return fallback;
  }

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (error) {
    throw new Error(
      `Saved data "${key}" is invalid and needs to be cleared.`,
      { cause: error },
    );
  }

  if (!isValue(value)) {
    throw new Error(
      `Saved data "${key}" has an invalid format and needs to be cleared.`,
    );
  }

  return value;
}

export function writePreviewValue<T>(key: string, value: T): void {
  window.localStorage.setItem(
    `${STORAGE_PREFIX}${key}`,
    JSON.stringify(value),
  );
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isString(value: unknown): value is string {
  return typeof value === "string";
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
}
