import { NextRequest } from "next/server";
import { getServerSideConfig } from "../config/server";
import md5 from "spark-md5";
import { ACCESS_CODE_PREFIX, ModelProvider } from "../constant";

function getIP(req: NextRequest) {
  let ip = req.ip ?? req.headers.get("x-real-ip");
  const forwardedFor = req.headers.get("x-forwarded-for");

  if (!ip && forwardedFor) {
    ip = forwardedFor.split(",").at(0) ?? "";
  }

  return ip;
}

function parseApiKey(bearToken: string) {
  const token = bearToken.trim().replaceAll("Bearer ", "").trim();
  const isApiKey = !token.startsWith(ACCESS_CODE_PREFIX);

  return {
    accessCode: isApiKey ? "" : token.slice(ACCESS_CODE_PREFIX.length),
    apiKey: isApiKey ? token : "",
  };
}

/**
 * Check a plain-text access code against the hashed allowlist from CODE.
 */
export function isValidAccessCode(code: string | undefined | null): boolean {
  if (!code) return false;
  const serverConfig = getServerSideConfig();
  if (!serverConfig.needCode) return false;
  const hashedCode = md5.hash(code.trim()).trim();
  return serverConfig.codes.has(hashedCode);
}

export function auth(req: NextRequest, modelProvider: ModelProvider) {
  const authToken = req.headers.get("Authorization") ?? "";

  // check if it is openai api key or user token
  const { accessCode, apiKey } = parseApiKey(authToken);

  const serverConfig = getServerSideConfig();

  // Fail closed: phChat must always be protected by an access code.
  if (!serverConfig.needCode) {
    return {
      error: true,
      msg: "access code is not configured on the server",
    };
  }

  // Never expose the access code or its hash in logs.
  console.log(
    "[Auth]",
    new Date().toISOString(),
    "ip:",
    getIP(req) ?? "unknown",
    "hasAccessCode:",
    !!accessCode,
  );

  if (serverConfig.hideUserApiKey && !!apiKey) {
    return {
      error: true,
      msg: "you are not allowed to access with your own api key",
    };
  }

  // A valid access code is always required (user-supplied API keys are
  // disabled via HIDE_USER_API_KEY=1 in production).
  if (!isValidAccessCode(accessCode)) {
    return {
      error: true,
      msg: !accessCode ? "empty access code" : "wrong access code",
    };
  }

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
    // Fail closed: never forward the access code to an upstream provider.
    console.error("[Auth] server api key is not configured");
    return {
      error: true,
      msg: "server api key is not configured",
    };
  }

  console.log("[Auth] use system api key");
  req.headers.set("Authorization", `Bearer ${systemApiKey}`);

  return {
    error: false,
  };
}
