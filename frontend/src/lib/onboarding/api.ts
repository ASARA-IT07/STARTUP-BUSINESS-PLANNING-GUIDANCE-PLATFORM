import { clearSession, getToken } from "./session";

// The shared backend (backend/). Its .env sets PORT=4100, next to Marketing's server on 4000.
const ORIGIN =
  process.env.NEXT_PUBLIC_API_URL ?? process.env.NEXT_PUBLIC_LEGAL_API_URL ?? "http://127.0.0.1:4100";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const OFFLINE_MESSAGE = "Can't reach the server right now. Check your connection and try again.";

type Options = { method?: string; body?: unknown; signedIn?: boolean };

export async function api<T>(path: string, { method = "GET", body, signedIn = true }: Options = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = signedIn ? getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${ORIGIN}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, OFFLINE_MESSAGE);
  }

  if (res.status === 401 && signedIn) clearSession();
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
    throw new ApiError(res.status, typeof message === "string" ? message : "Something went wrong. Try again.");
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

const queues = new Map<string, Promise<unknown>>();

/** Sends saves for one thing in the order they were made, so an older save never wins. */
export function sendInOrder(key: string, task: () => Promise<unknown>) {
  const next = (queues.get(key) ?? Promise.resolve()).then(task).catch((error) => {
    console.warn(`Couldn't save ${key}; it will be sent with the next change.`, error);
  });
  queues.set(key, next);
  return next;
}
