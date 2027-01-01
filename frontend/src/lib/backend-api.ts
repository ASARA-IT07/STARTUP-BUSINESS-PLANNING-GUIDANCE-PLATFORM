import { getAccessToken } from "@/lib/onboarding/session";

const API_ORIGIN =
  process.env.NEXT_PUBLIC_ASARA_API_URL?.replace(/\/+$/, "") ??
  "http://127.0.0.1:4000";

export class BackendApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "BackendApiError";
  }
}

export async function backendRequest<T>(
  path: string,
  init: RequestInit = {},
  authenticated = true,
): Promise<T> {
  const token = authenticated ? getAccessToken() : null;
  if (authenticated && !token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  let response: Response;
  try {
    response = await fetch(`${API_ORIGIN}/api${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new Error(
      `Could not reach the ASARA backend at ${API_ORIGIN}. Start the backend and try again.`,
    );
  }

  const rawBody = await response.text();
  let payload: unknown;
  if (rawBody) {
    try {
      payload = JSON.parse(rawBody);
    } catch {
      payload = rawBody;
    }
  }

  if (!response.ok) {
    const bodyMessage =
      typeof payload === "object" && payload !== null && "message" in payload
        ? payload.message
        : payload;
    const message =
      typeof bodyMessage === "string"
        ? bodyMessage
        : Array.isArray(bodyMessage)
          ? bodyMessage.filter((value): value is string => typeof value === "string").join(", ")
          : `The backend request failed (${response.status}).`;
    throw new BackendApiError(message, response.status);
  }

  return payload as T;
}
