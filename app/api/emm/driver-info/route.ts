import { NextRequest, NextResponse } from "next/server";
import { fetchDriverInfo } from "@/lib/server/emm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const locomotiveNumber = sp.get("locomotiveNumber");
  const modelId = sp.get("modelId");
  const forDate = sp.get("forDate") ?? undefined;

  if (!locomotiveNumber || !modelId) {
    return NextResponse.json(
      { error: "locomotiveNumber and modelId are required" },
      { status: 400 }
    );
  }

  try {
    const data = await fetchDriverInfo(
      locomotiveNumber,
      Number(modelId),
      forDate
    );
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "EMM request failed" },
      { status: 502 }
    );
  }
}
