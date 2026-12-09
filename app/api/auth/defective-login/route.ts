import { NextResponse } from "next/server";
import { getServerApiBaseUrl } from "@/lib/server/backend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Server-side auto-login for the defective-works create page. The service
// account username/password are read from server-only env (DEFECTIVE_LOGIN_*)
// and never reach the browser; only the resulting access token is returned.
export async function POST() {
  const username = process.env.DEFECTIVE_LOGIN_USERNAME;
  const password = process.env.DEFECTIVE_LOGIN_PASSWORD;

  if (!username || !password) {
    return NextResponse.json(
      {
        error:
          "Defective-works login is not configured (set DEFECTIVE_LOGIN_USERNAME and DEFECTIVE_LOGIN_PASSWORD)",
      },
      { status: 500 }
    );
  }

  const baseUrl = getServerApiBaseUrl();
  if (!baseUrl) {
    return NextResponse.json(
      { error: "Backend base URL is not configured" },
      { status: 500 }
    );
  }

  try {
    const response = await fetch(`${baseUrl}/account/auth/login/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
      cache: "no-store",
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      return NextResponse.json(
        data ?? { error: "Login failed" },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Login request failed" },
      { status: 502 }
    );
  }
}
