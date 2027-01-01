import {
  TEST_PERSON,
  TEST_VALUES,
  testValue,
  USER_KEY,
} from "@/legal/config/features";
import { NotFoundError } from "@/legal/services/errors";
import { isRole, type Role } from "@/legal/types/auth";
import { getAccessToken, setAccessToken } from "@/lib/onboarding/session";

// Where the server is. Legal's addresses all start with /api/legal.
const ORIGIN = (
  process.env.NEXT_PUBLIC_LEGAL_API_URL ??
  process.env.NEXT_PUBLIC_ASARA_API_URL ??
  "http://127.0.0.1:4000"
).replace(/\/+$/, "");

// For the automated tests only: the test settings pick one of the server's test
// tokens. The server still checks what the token may do.
export function devToken(
  needs: Role | null,
  roles: Role[] = (testValue("legal.dev.roles") ?? "OWNER")
    .split(",")
    .filter(isRole),
  person = testValue(USER_KEY) ?? TEST_PERSON,
) {
  // Without the needed role, send another one, so the server refuses it.
  const role = needs && roles.includes(needs) ? needs : roles[0];
  // No role at all is a guest: a token the server does not know, so 401.
  if (!role) return "no-role";
  if (
    (role === "CURATOR" || role === "ADMIN") &&
    roles.includes("CURATOR") &&
    roles.includes("ADMIN")
  )
    return "dev-curator-admin";
  if (role === "CURATOR") return "dev-curator";
  if (role === "ADMIN") return "dev-admin";
  return person === TEST_PERSON ? "dev-owner" : "dev-other-owner";
}

export interface Call {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  // The role the server asks for. null: any signed-in user.
  role: Role | null;
  // Sent as JSON.
  body?: unknown;
  // Sent as a file upload.
  form?: FormData;
}

// The server no longer accepts the login. AccountGate hears this and opens the login
// page. Only this tab's token goes; what other modules keep stays.
function forgetToken() {
  setAccessToken("");
  window.dispatchEvent(new Event("storage"));
}

export async function send(path: string, call: Call) {
  // Everyone else sends the token of the account they logged in with.
  const token = TEST_VALUES ? devToken(call.role) : getAccessToken();
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (call.body !== undefined) headers["Content-Type"] = "application/json";
  let response: Response;
  try {
    response = await fetch(`${ORIGIN}/api/legal${path}`, {
      method: call.method ?? "GET",
      headers,
      body:
        call.form ??
        (call.body === undefined ? undefined : JSON.stringify(call.body)),
    });
  } catch {
    throw new Error("The server cannot be reached. Try again.");
  }
  if (response.ok) return response;
  if (response.status === 401 && !TEST_VALUES) forgetToken();
  if (response.status === 404) throw new NotFoundError();
  // The server's own words, which are written for people.
  const failure = (await response.json().catch(() => null)) as {
    message?: string | string[];
  } | null;
  throw new Error(
    [failure?.message ?? "Something went wrong."].flat().join(" "),
  );
}

export async function request<T>(path: string, call: Call): Promise<T> {
  const response = await send(path, call);
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

// Downloads are two steps: ask for a short-lived link, then fetch it.
// null when there is no file.
export async function download(path: string, role: Role | null) {
  try {
    const link = await request<{ url: string }>(path, { role });
    const response = await fetch(`${ORIGIN}${link.url}`);
    return response.ok ? await response.blob() : null;
  } catch (error) {
    if (error instanceof NotFoundError) return null;
    throw error;
  }
}

// A record id in an address. Encoded, so it can never change the path.
export const id = encodeURIComponent;

export const upload = (fields: Record<string, unknown>, file?: File | null) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields))
    form.set(name, typeof value === "string" ? value : JSON.stringify(value));
  // The file goes last: the server reads the fields first.
  if (file) form.set("file", file);
  return form;
};
