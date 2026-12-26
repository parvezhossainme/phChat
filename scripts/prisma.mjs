#!/usr/bin/env node
/**
 * Run the Prisma CLI with .env.local loaded as environment variables.
 *
 * Usage:
 *   node scripts/prisma.mjs migrate deploy
 *   node scripts/prisma.mjs migrate status
 *   node scripts/prisma.mjs studio
 *
 * Why this exists: Prisma only auto-loads `.env`, while Next.js uses
 * `.env.local`. `source .env.local` also breaks in zsh/bash because values
 * contain characters like `(`, `&`, `,` and spaces. This wrapper parses the
 * file safely and does not override variables already set in the environment
 * (so Vercel/CI values take precedence).
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = path.join(root, ".env.local");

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
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

const prismaBin = path.join(root, "node_modules", "prisma", "build", "index.js");
if (!fs.existsSync(prismaBin)) {
  console.error(
    "Prisma CLI not found. Run `npx yarn@1.22.19 install` first.",
  );
  process.exit(1);
}

const result = spawnSync(process.execPath, [prismaBin, ...process.argv.slice(2)], {
  stdio: "inherit",
  cwd: root,
  env: process.env,
});

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
