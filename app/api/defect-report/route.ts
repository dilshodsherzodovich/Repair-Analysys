import { NextRequest, NextResponse } from "next/server";

/**
 * Server-side backend access for the public "report a defect" page
 * (/defective-works/create).
 *
 * The page needs a backend account to read the reference lists and create
 * revision-journal entries. That account's username/password used to be
 * hard-coded in the page's JavaScript (security report 2.2.4). They now live in
 * SERVER-ONLY env vars (no NEXT_PUBLIC_ prefix, never shipped to the browser):
 *
 *   DEFECT_REPORT_USERNAME, DEFECT_REPORT_PASSWORD
 *   DEFECT_REPORT_API_URL   (optional; defaults to NEXT_PUBLIC_PROD_API_BASE_URL)
 *
 * The browser never receives the account's token either: this route makes only
 * the calls the page needs and returns their data.
 */

const USERNAME = process.env.DEFECT_REPORT_USERNAME || "";
const PASSWORD = process.env.DEFECT_REPORT_PASSWORD || "";
const API_BASE = (
  process.env.DEFECT_REPORT_API_URL ||
  process.env.NEXT_PUBLIC_PROD_API_BASE_URL ||
  ""
).replace(/\/+$/, "");

// The only backend reads the page may do through this route.
const READ_RESOURCES: Record<string, { path: string; params: Record<string, string> }> = {
  locomotives: { path: "/sorted/locomotives/", params: { no_page: "true" } },
  organizations: { path: "/organizations/", params: {} },
  "ech-groups": {
    path: "/revision-journal-groups/",
    params: { no_page: "true", ordering: "name" },
  },
  // TU-152 defect groups of one locomotive (?locomotive=<id>, digits only).
  "remark-groups": {
    path: "/revision-remark-groups/",
    params: { only_active: "true", no_page: "true" },
  },
};
// Resources that take ?locomotive=<id> from the caller.
const LOCOMOTIVE_SCOPED = new Set(["remark-groups"]);
const CREATE_PATH = "/revision-journal/bulk_create_values/";
const MAX_ISSUES = 50;

let cachedToken: { access: string; exp: number } | null = null;

const tokenExpiry = (token: string): number => {
  try {
    const payload = JSON.parse(
      Buffer.from(token.split(".")[1], "base64url").toString("utf8")
    );
    return typeof payload.exp === "number" ? payload.exp * 1000 : 0;
  } catch {
    return 0;
  }
};

async function serviceToken(force = false): Promise<string | null> {
  if (!force && cachedToken && cachedToken.exp - Date.now() > 60_000) {
    return cachedToken.access;
  }
  const res = await fetch(`${API_BASE}/account/auth/login/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: USERNAME, password: PASSWORD }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { access?: string };
  if (!data.access) return null;
  cachedToken = { access: data.access, exp: tokenExpiry(data.access) };
  return data.access;
}

/** Call the backend with the service account; logs in again once on 401. */
async function backend(path: string, init: RequestInit = {}): Promise<Response> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await serviceToken(attempt > 0);
    if (!token) {
      return NextResponse.json({ detail: "Service unavailable." }, { status: 502 });
    }
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init.headers || {}),
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });
    if (res.status === 401 && attempt === 0) continue;
    const body = await res.text();
    return new NextResponse(body, {
      status: res.status,
      headers: { "Content-Type": res.headers.get("Content-Type") || "application/json" },
    });
  }
  return NextResponse.json({ detail: "Service unavailable." }, { status: 502 });
}

function notConfigured() {
  if (!USERNAME || !PASSWORD || !API_BASE) {
    console.error(
      "defect-report: DEFECT_REPORT_USERNAME / DEFECT_REPORT_PASSWORD / API URL are not set"
    );
    return NextResponse.json({ detail: "Service is not configured." }, { status: 503 });
  }
  return null;
}

export async function GET(request: NextRequest) {
  const missing = notConfigured();
  if (missing) return missing;
  const resource = READ_RESOURCES[request.nextUrl.searchParams.get("resource") || ""];
  if (!resource) {
    return NextResponse.json({ detail: "Unknown resource." }, { status: 400 });
  }
  const resourceName = request.nextUrl.searchParams.get("resource") || "";
  const params: Record<string, string> = { ...resource.params };
  if (LOCOMOTIVE_SCOPED.has(resourceName)) {
    const locomotive = request.nextUrl.searchParams.get("locomotive") || "";
    if (!/^\d+$/.test(locomotive)) {
      return NextResponse.json({ detail: "locomotive is required." }, { status: 400 });
    }
    params.locomotive = locomotive;
  }
  const qs = new URLSearchParams(params).toString();
  return backend(qs ? `${resource.path}?${qs}` : resource.path);
}

export async function POST(request: NextRequest) {
  const missing = notConfigured();
  if (missing) return missing;
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ detail: "Invalid JSON." }, { status: 400 });
  }
  if (!Array.isArray(payload) || payload.length === 0 || payload.length > MAX_ISSUES) {
    return NextResponse.json(
      { detail: `Send between 1 and ${MAX_ISSUES} issues.` },
      { status: 400 }
    );
  }
  // Forward only the fields the public form fills in.
  const allowed = [
    "locomotive",
    "group_ech",
    "organization_id",
    "train_driver",
    "issue",
    "date",
    "remark",
    "remark_group",
  ];
  const clean = payload.map((item) =>
    Object.fromEntries(
      Object.entries((item ?? {}) as Record<string, unknown>).filter(([k]) =>
        allowed.includes(k)
      )
    )
  );
  return backend(CREATE_PATH, { method: "POST", body: JSON.stringify(clean) });
}
