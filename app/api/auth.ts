import { NextRequest } from "next/server";
import { getServerSideConfig } from "../config/server";
import { ModelProvider } from "../constant";
import { getSessionUser, PublicUser } from "../lib/auth";

export type AuthedRequest = NextRequest & { __phchatUser?: PublicUser };

/**
 * Authenticate an API request using the HttpOnly session cookie stored in
 * Postgres (see app/lib/auth.ts), then inject the server-side API key.
 *
 * Client-supplied API keys are never used.
 */
export async function auth(req: NextRequest, modelProvider: ModelProvider) {
  const serverConfig = getServerSideConfig();

  if (
    serverConfig.hideUserApiKey &&
    req.headers.get("Authorization")?.trim()
  ) {
    return {
      error: true,
      msg: "you are not allowed to access with your own api key",
    };
  }

  let user: PublicUser | null = null;
  try {
    user = await getSessionUser(req);
  } catch (e) {
    console.error("[Auth] session lookup failed", (e as Error)?.name);
    return {
      error: true,
      msg: "authentication service unavailable",
    };
  }

  if (!user) {
    return {
      error: true,
      msg: "unauthorized",
    };
  }

  // Attach the authenticated user for downstream rate limiting. This is set
  // in-memory on the request object, never read from client headers.
  (req as AuthedRequest).__phchatUser = user;

  // Inject the server-side API key. The client never sees it.
  let systemApiKey: string | undefined;

  switch (modelProvider) {
    case ModelProvider.Stability:
      systemApiKey = serverConfig.stabilityApiKey;
      break;
    case ModelProvider.GeminiPro:
      systemApiKey = serverConfig.googleApiKey;
      break;
    case ModelProvider.Claude:
      systemApiKey = serverConfig.anthropicApiKey;
      break;
    case ModelProvider.Doubao:
      systemApiKey = serverConfig.bytedanceApiKey;
      break;
    case ModelProvider.Ernie:
      systemApiKey = serverConfig.baiduApiKey;
      break;
    case ModelProvider.Qwen:
      systemApiKey = serverConfig.alibabaApiKey;
      break;
    case ModelProvider.Moonshot:
      systemApiKey = serverConfig.moonshotApiKey;
      break;
    case ModelProvider.Iflytek:
      systemApiKey =
        serverConfig.iflytekApiKey + ":" + serverConfig.iflytekApiSecret;
      break;
    case ModelProvider.DeepSeek:
      systemApiKey = serverConfig.deepseekApiKey;
      break;
    case ModelProvider.XAI:
      systemApiKey = serverConfig.xaiApiKey;
      break;
    case ModelProvider.ChatGLM:
      systemApiKey = serverConfig.chatglmApiKey;
      break;
    case ModelProvider.SiliconFlow:
      systemApiKey = serverConfig.siliconFlowApiKey;
      break;
    case ModelProvider.GPT:
    default:
      if (req.nextUrl.pathname.includes("azure/deployments")) {
        systemApiKey = serverConfig.azureApiKey;
      } else {
        systemApiKey = serverConfig.apiKey;
      }
  }

  if (!systemApiKey) {
    console.error("[Auth] server api key is not configured");
    return {
      error: true,
      msg: "server api key is not configured",
    };
  }

  req.headers.set("Authorization", `Bearer ${systemApiKey}`);

  return {
    error: false,
    user,
  };
}
