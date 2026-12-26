import { NextResponse } from "next/server";

// Tencent Hunyuan is not used by phChat. Disabled to reduce attack surface.
export async function GET() {
  return NextResponse.json(
    { error: true, msg: "this provider is disabled on phChat" },
    { status: 403 },
  );
}

export const POST = GET;
export const runtime = "edge";
