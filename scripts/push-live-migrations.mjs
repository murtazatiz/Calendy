// Applies database migrations that the live Supabase project doesn't have yet (D-094).
//
//   pnpm db:push:live            apply what's missing
//   pnpm db:push:live --dry-run  only list it
//
// Uses Supabase's Management API. It needs a Supabase personal access token in
// SUPABASE_ACCESS_TOKEN. In Calendy's cloud sessions the network proxy adds the token
// itself, so nothing needs setting there. Each migration runs as one transaction together
// with its entry in supabase_migrations.schema_migrations, so a failure changes nothing.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PROJECT_REF = process.env.SUPABASE_PROJECT_REF ?? "apubjvopuokfcdwdjfis"; // "Calendy", Mumbai
const TOKEN = process.env.SUPABASE_ACCESS_TOKEN ?? "proxy-injected";
const DIR = join(import.meta.dirname, "../supabase/migrations");
const dryRun = process.argv.includes("--dry-run");

async function query(sql) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: sql }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`Supabase answered ${res.status}: ${body}`);
  return JSON.parse(body);
}

const applied = new Set(
  (await query("select version from supabase_migrations.schema_migrations")).map((row) => row.version),
);
const pending = readdirSync(DIR)
  .filter((f) => /^\d+_.+\.sql$/.test(f))
  .sort()
  .map((file) => {
    const [, version, name] = file.match(/^(\d+)_(.+)\.sql$/);
    return { file, version, name };
  })
  .filter((m) => !applied.has(m.version));

if (pending.length === 0) {
  console.log("The live database is up to date.");
  process.exit(0);
}

for (const m of pending) {
  if (dryRun) {
    console.log(`Would apply ${m.file}`);
    continue;
  }
  const sql = readFileSync(join(DIR, m.file), "utf8");
  const tag = "$calendy_migration$";
  if (sql.includes(tag)) throw new Error(`${m.file} contains ${tag}; pick another quoting tag in this script.`);
  // One request = one transaction: the migration and its record go in together, or not at all.
  await query(
    `${sql}\n;\ninsert into supabase_migrations.schema_migrations (version, name, statements) ` +
      `values ('${m.version}', '${m.name}', array[${tag}${sql}${tag}]);`,
  );
  console.log(`Applied ${m.file}`);
}
