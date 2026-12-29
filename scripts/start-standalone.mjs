#!/usr/bin/env node
/**
 * Start the Next.js standalone production server.
 *
 * Next does not copy static assets into `.next/standalone` automatically, and
 * the standalone server changes its working directory to `.next/standalone`
 * before loading environment files. This launcher:
 *   1. copies `.next/static` and `public` into the standalone directory,
 *   2. loads `.env.local` safely into the child environment (same dotenv
 *      parsing rules as `scripts/prisma.mjs`; `source .env.local` breaks on
 *      values containing `(`, `&`, `,` and spaces), and
 *   3. runs `node server.js` with `PORT` (default 3000).
 *
 * Usage:
 *   node scripts/start-standalone.mjs
 *   PORT=4000 node scripts/start-standalone.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const standaloneDir = path.join(root, ".next", "standalone");
const serverJs = path.join(standaloneDir, "server.js");

if (!fs.existsSync(serverJs)) {
  console.error(
    "Standalone build not found at .next/standalone/server.js.\n" +
      "Run `yarn build` (or `./run.sh build`) first.",
  );
  process.exit(1);
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(src, dest, { recursive: true });
}

copyDir(
  path.join(root, ".next", "static"),
  path.join(standaloneDir, ".next", "static"),
);
copyDir(path.join(root, "public"), path.join(standaloneDir, "public"));

function stripQuotes(value) {
  if (value.length >= 2) {
    const first = value[0];
    const last = value[value.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return value.slice(1, -1);
    }
  }
  return value;
}

const env = { ...process.env };
const envPath = path.join(root, ".env.local");
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("export ")) line = line.slice(7).trim();
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    const value = stripQuotes(line.slice(eq + 1).trim());
    if (env[key] === undefined) {
      env[key] = value;
    }
  }
}
env.PORT = process.env.PORT || "3000";

const child = spawn(process.execPath, ["server.js"], {
  cwd: standaloneDir,
  env,
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    if (!child.killed) child.kill(signal);
  });
}

child.on("exit", (code, signal) => {
  process.exit(code ?? (signal ? 0 : 1));
});
