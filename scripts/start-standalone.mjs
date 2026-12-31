// Runs the production standalone server locally (same layout as the Docker image).
// Usage: npm run build && node scripts/start-standalone.mjs [port]
import { cpSync, existsSync } from "node:fs";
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
