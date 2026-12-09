import { NextRequest, NextResponse } from "next/server";
import { fetchLocationHistory } from "@/lib/server/emm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const imei = req.nextUrl.searchParams.get("imei");

  if (!imei) {
    return NextResponse.json({ error: "imei is required" }, { status: 400 });
  }

  try {
    const data = await fetchLocationHistory(imei);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "EMM request failed" },
      { status: 502 }
    );
  }
}
