// Writes each app's local settings file from the running local Supabase.
// These are Supabase's standard local-development keys, not real secrets, but the
// files are still git-ignored so real keys can never be committed by mistake.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const status = JSON.parse(
  execFileSync("pnpm", ["exec", "supabase", "status", "-o", "json"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }),
);

// Web Push keys for this computer only (issue #13). Kept between runs so browsers that
// turned Alerts on stay subscribed; made fresh the first time.
const webEnvPath = new URL("apps/web/.env.local", `file://${root}`);
const previous = existsSync(webEnvPath) ? readFileSync(webEnvPath, "utf8") : "";
const kept = (key) => previous.match(new RegExp(`^${key}=(.+)$`, "m"))?.[1];
let vapid = { publicKey: kept("NEXT_PUBLIC_VAPID_PUBLIC_KEY"), privateKey: kept("VAPID_PRIVATE_KEY") };
// The secret that encrypts AI keys (issue #20, ADR 0002): this computer's own, kept between runs.
const aiKeySecret = kept("AI_KEY_SECRET") ?? (await import("node:crypto")).randomBytes(32).toString("base64");
if (!vapid.publicKey || !vapid.privateKey) {
  const webPush = (await import("web-push")).default;
  vapid = webPush.generateVAPIDKeys();
}

const files = {
  "apps/web/.env.local": {
    NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
    MAILPIT_URL: status.MAILPIT_URL,
    // The server's own key, for the Alert sender. Local Supabase's standard key, not a real secret.
    SUPABASE_SECRET_KEY: status.SECRET_KEY,
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: vapid.publicKey,
    VAPID_PRIVATE_KEY: vapid.privateKey,
    VAPID_SUBJECT: "http://localhost:3000",
    ALERTS_SECRET: "local-alerts-secret",
    // Lets the automatic tests run the Alert sender with a pretend clock and a pretend sender.
    ALERTS_ALLOW_TEST_CLOCK: "1",
    AI_KEY_SECRET: aiKeySecret,
    // Pretend AI providers for local runs and tests: keys containing "good" work, others don't,
    // and documents are read from saved sample answers (no real AI calls, no cost).
    AI_PROVIDER_STUB: "1",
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
