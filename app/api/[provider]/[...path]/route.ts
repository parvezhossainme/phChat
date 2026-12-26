import { ApiPath } from "@/app/constant";
import { NextRequest, NextResponse } from "next/server";
import { handle as openaiHandler } from "../../openai";

/**
 * phChat only exposes the OpenAI-compatible provider (TokenHarbor).
 * All other upstream providers and the legacy generic proxy are disabled.
 */
async function handle(
  req: NextRequest,
  { params }: { params: { provider: string; path: string[] } },
) {
  const apiPath = `/api/${params.provider}`;

  if (apiPath === ApiPath.OpenAI) {
    return openaiHandler(req, { params });
  }

  return NextResponse.json(
    { error: true, msg: "this provider is disabled on phChat" },
    { status: 403 },
  );
}

export const GET = handle;
export const POST = handle;

export const runtime = "nodejs";
export const maxDuration = 300;
