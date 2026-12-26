import { getServerSideConfig } from "@/app/config/server";
import { PCHAT_MODELS } from "@/app/config/phchat";
import { ModelProvider, OpenaiPath } from "@/app/constant";
import { prettyObject } from "@/app/utils/format";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "./auth";
import { requestOpenai } from "./common";

// Only the chat completions and model listing paths are proxied.
// Speech, image generation, billing/usage endpoints are intentionally disabled.
const ALLOWED_PATH = new Set<string>([
  OpenaiPath.ChatPath,
  OpenaiPath.ListModelPath,
]);

function getAllowedModelsResponse() {
  return {
    object: "list",
    data: PCHAT_MODELS.map((m) => ({
      id: m.id,
      object: "model",
      created: 1700000000,
      owned_by: "tokenharbor",
      label: m.label,
      tier: m.tier,
      vision: m.vision,
      reasoning: m.reasoning,
      context_length: m.contextLength,
    })),
  };
}

export async function handle(
  req: NextRequest,
  { params }: { params: { path: string[] } },
) {
  const subpath = params.path.join("/");

  if (req.method === "OPTIONS") {
    return NextResponse.json({ body: "OK" }, { status: 200 });
  }

  if (!ALLOWED_PATH.has(subpath)) {
    return NextResponse.json(
      {
        error: true,
        msg: "you are not allowed to request " + subpath,
      },
      { status: 403 },
    );
  }

  const authResult = await auth(req, ModelProvider.GPT);
  if (authResult.error) {
    return NextResponse.json(authResult, {
      status: 401,
    });
  }

  // Return the server-controlled model list (never the full upstream catalog).
  if (subpath === OpenaiPath.ListModelPath) {
    if (req.method !== "GET") {
      return NextResponse.json(
        { error: true, msg: "method not allowed" },
        { status: 405 },
      );
    }
    return NextResponse.json(getAllowedModelsResponse(), { status: 200 });
  }

  if (subpath === OpenaiPath.ChatPath) {
    if (req.method !== "POST") {
      return NextResponse.json(
        { error: true, msg: "method not allowed" },
        { status: 405 },
      );
    }
  }

  try {
    const serverConfig = getServerSideConfig();
    if (!serverConfig.baseUrl) {
      return NextResponse.json(
        { error: true, msg: "upstream base URL is not configured" },
        { status: 500 },
      );
    }
    const response = await requestOpenai(req);
    return response;
  } catch (e) {
    console.error("[OpenAI] ", e);
    return NextResponse.json(prettyObject(e), { status: 500 });
  }
}
