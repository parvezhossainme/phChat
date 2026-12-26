import { NextResponse } from "next/server";

/**
 * Legacy generic proxy from upstream NextChat has been disabled.
 * It forwarded requests to client-supplied URLs (x-base-url), which would
 * allow arbitrary upstream URL overrides / SSRF.
 */
export async function handle() {
  return NextResponse.json(
    { error: true, msg: "generic proxy is disabled on phChat" },
    { status: 403 },
  );
}
