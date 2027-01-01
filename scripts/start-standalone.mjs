// Runs the production standalone server locally (same layout as the Docker image).
// Usage: npm run build && node scripts/start-standalone.mjs [port]
import { chmodSync, cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const out = path.join(root, ".next", "standalone");
if (!existsSync(path.join(out, "server.js"))) {
  console.error("No standalone build found. Run `npm run build` first.");
  process.exit(1);
}
// Standalone output does not include static assets, public files or migrations.
cpSync(path.join(root, ".next", "static"), path.join(out, ".next", "static"), { recursive: true });
cpSync(path.join(root, "public"), path.join(out, "public"), { recursive: true });
cpSync(path.join(root, "drizzle"), path.join(out, "drizzle"), { recursive: true });
cpSync(path.join(root, "src", "assets", "fonts"), path.join(out, "src", "assets", "fonts"), { recursive: true });

// Load .env (gitignored). If there is no usable SESSION_SECRET, make one and save it there,
// so logins survive restarts without copying a secret by hand.
const envFile = path.join(root, ".env");
if ((process.env.SESSION_SECRET ?? "").length < 32) delete process.env.SESSION_SECRET; // ignore placeholders
if (existsSync(envFile)) process.loadEnvFile(envFile);
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  const secret = randomBytes(32).toString("base64url");
  const old = existsSync(envFile) ? readFileSync(envFile, "utf8") : "";
  const rest = old.split(/\r?\n/).filter((l) => l.trim() && !/^\s*SESSION_SECRET\s*=/.test(l));
  if (existsSync(envFile)) chmodSync(envFile, 0o600); // owner-only (no effect on Windows ACLs)
  writeFileSync(envFile, [`SESSION_SECRET=${secret}`, ...rest].join("\n") + "\n", { mode: 0o600 });
  process.env.SESSION_SECRET = secret;
  console.log("Created a new SESSION_SECRET in .env");
}

const port = process.argv[2] ?? process.env.PORT ?? "3000";
const abs = (p) => (p ? path.resolve(root, p) : undefined);
const child = spawn(process.execPath, ["server.js"], {
  cwd: out,
  stdio: "inherit",
  env: {
    ...process.env,
    PORT: port,
    HOSTNAME: process.env.HOSTNAME ?? "0.0.0.0",
    DATABASE_PATH: abs(process.env.DATABASE_PATH ?? "./data/bizos.db"),
    UPLOADS_DIR: abs(process.env.UPLOADS_DIR ?? "./uploads"),
  },
});
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
child.on("exit", (code) => process.exit(code ?? 0));
