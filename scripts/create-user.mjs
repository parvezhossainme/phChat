#!/usr/bin/env node
/**
 * phChat user management helper (run locally against Neon).
 *
 * Usage:
 *   node scripts/create-user.mjs --email you@example.com --password 'strong-password' [--name "Name"] [--admin]
 *   node scripts/create-user.mjs --email you@example.com --admin --reset-password
 *
 * - Creates the user if missing, or updates the existing user.
 * - If --password is omitted, a random password is generated and printed once.
 * - Loads .env.local automatically when DATABASE_URL is not already set.
 */
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

function loadEnvLocal() {
  if (process.env.DATABASE_URL) return;
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    if (!process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
    }
  }
}

function parseArgs(argv) {
  const args = { admin: false, resetPassword: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--email") args.email = argv[++i];
    else if (a === "--password") args.password = argv[++i];
    else if (a === "--name") args.name = argv[++i];
    else if (a === "--admin") args.admin = true;
    else if (a === "--user") args.admin = false;
    else if (a === "--reset-password") args.resetPassword = true;
    else if (a === "--help" || a === "-h") args.help = true;
    else {
      console.error(`Unknown argument: ${a}`);
      process.exit(1);
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
if (args.help || !args.email) {
  console.log(
    `phChat user helper

Usage:
  node scripts/create-user.mjs --email <email> --password <password> [--name <name>] [--admin]
  node scripts/create-user.mjs --email <email> --reset-password [--admin]

Options:
  --email           Account email (required)
  --password        Password (min 10 chars). Generated if omitted.
  --name            Display name (optional)
  --admin           Set role to ADMIN
  --user            Set role to USER
  --reset-password  Generate a new random password and print it once
`,
  );
  process.exit(args.help ? 0 : 1);
}

loadEnvLocal();

const email = String(args.email).trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Invalid email address.");
  process.exit(1);
}

let password = args.password;
if (!password) {
  password = randomBytes(12).toString("base64url");
  console.log("Generated password (save it now):", password);
}
if (password.length < 10) {
  console.error("Password must be at least 10 characters.");
  process.exit(1);
}

const prisma = new PrismaClient();
try {
  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await prisma.user.findUnique({ where: { email } });
  const role = args.admin ? "ADMIN" : existing?.role ?? "USER";

  const user = existing
    ? await prisma.user.update({
        where: { email },
        data: {
          passwordHash,
          ...(args.name !== undefined ? { name: args.name.trim() || null } : {}),
          ...(args.admin ? { role: "ADMIN" } : {}),
        },
        select: { id: true, email: true, name: true, role: true },
      })
    : await prisma.user.create({
        data: {
          email,
          name: args.name?.trim() || null,
          passwordHash,
          role,
        },
        select: { id: true, email: true, name: true, role: true },
      });

  // Invalidate existing sessions when resetting a password.
  if (existing && (args.resetPassword || args.password)) {
    await prisma.authSession.deleteMany({ where: { userId: user.id } });
  }

  console.log(
    existing ? "Updated user:" : "Created user:",
    JSON.stringify(user),
  );
} catch (e) {
  console.error("Failed:", e?.message || e);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
