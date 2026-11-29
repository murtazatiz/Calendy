// Writes each app's local settings file from the running local Supabase.
// These are Supabase's standard local-development keys, not real secrets, but the
// files are still git-ignored so real keys can never be committed by mistake.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const status = JSON.parse(
  execFileSync("pnpm", ["exec", "supabase", "status", "-o", "json"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }),
);

const files = {
  "apps/web/.env.local": {
    NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
    MAILPIT_URL: status.MAILPIT_URL,
  },
  // 10.0.2.2 is how the Android emulator reaches this computer. On a real phone,
  // replace it with this computer's address on your Wi-Fi network.
  "apps/mobile/.env.local": {
    EXPO_PUBLIC_SUPABASE_URL: status.API_URL.replace("127.0.0.1", "10.0.2.2"),
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
  },
};

for (const [path, values] of Object.entries(files)) {
  const body = Object.entries(values).map(([key, value]) => `${key}=${value}`).join("\n");
  writeFileSync(new URL(path, `file://${root}`), `${body}\n`);
  console.log(`Wrote ${path}`);
}
