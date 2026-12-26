import { NextRequest, NextResponse } from "next/server";
import { getServerSideConfig } from "@/app/config/server";
import { auth } from "../auth";
import { ModelProvider } from "@/app/constant";

/**
 * Upstream NextChat artifact sharing relies on Cloudflare KV credentials.
 * phChat does not configure those credentials, so this endpoint is disabled.
 */
async function handle(req: NextRequest) {
  const authResult = await auth(req, ModelProvider.GPT);
  if (authResult.error) {
    return NextResponse.json(authResult, { status: 401 });
  }

  const serverConfig = getServerSideConfig();
  if (
    !serverConfig.cloudflareAccountId ||
    !serverConfig.cloudflareKVNamespaceId ||
    !serverConfig.cloudflareKVApiKey
  ) {
    return NextResponse.json(
      { error: true, msg: "artifact sharing is disabled on phChat" },
      { status: 403 },
    );
  }

  return NextResponse.json(
    { error: true, msg: "artifact sharing is disabled on phChat" },
    { status: 403 },
  );
}

export const POST = handle;
export const GET = handle;

export const runtime = "nodejs";
