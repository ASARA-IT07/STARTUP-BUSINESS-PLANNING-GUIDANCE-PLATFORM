const api = "http://127.0.0.1:4000/api";
let login: Promise<string> | undefined;

async function signIn() {
  const response = await fetch(api + "/auth/login", {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: process.env.MARKETING_DEV_EMAIL,
      password: process.env.MARKETING_DEV_PASSWORD,
    }),
  });
  if (!response.ok) throw new Error("Marketing demo login failed");
  const { accessToken } = await response.json();
  if (!accessToken) throw new Error("Missing access token");
  return accessToken as string;
}

async function forward(request: Request) {
  const host = request.headers.get("host");
  if (process.env.NODE_ENV !== "development" ||
      process.env.NEXT_PUBLIC_MARKETING_LOCAL_DEMO !== "1" ||
      !process.env.MARKETING_DEV_EMAIL || !process.env.MARKETING_DEV_PASSWORD ||
      !["localhost:3000", "127.0.0.1:3000"].includes(host ?? "") ||
      request.headers.get("sec-fetch-site") !== "same-origin" ||
      (request.method !== "GET" && request.headers.get("origin") !== "http://" + host)) {
    return new Response(null, { status: 403 });
  }
  const url = new URL(request.url);
  const path = url.pathname.slice("/api/marketing-local/".length);
  const route = request.method + " " + path;
  if (!/^(GET (plans|providers)|POST plans|PATCH plans\/[\da-f-]{36}|PUT plans\/[\da-f-]{36}\/workspace)$/.test(route)) {
    return new Response(null, { status: 404 });
  }
  const body = request.method === "GET" ? undefined : await request.text();
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const current = login ??= signIn();
      const response = await fetch(api + "/marketing/" + path + (path === "providers" ? url.search : ""), {
        method: request.method, body, redirect: "error", cache: "no-store",
        headers: { Authorization: "Bearer " + await current, "Content-Type": "application/json" },
      });
      if (response.status !== 401) {
        return new Response(response.body, { status: response.status, headers: {
          "Content-Type": "application/json", "Cache-Control": "no-store",
        }});
      }
      if (login === current) login = undefined;
    }
  } catch {
    login = undefined;
  }
  return new Response(null, { status: 502 });
}

export { forward as GET, forward as POST, forward as PATCH, forward as PUT };
