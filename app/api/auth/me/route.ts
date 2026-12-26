import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/app/lib/auth";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json(
        { error: true, msg: "unauthorized" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { user },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("[Auth] me failed", (e as Error)?.name);
    return NextResponse.json(
      { error: true, msg: "unable to verify session" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
