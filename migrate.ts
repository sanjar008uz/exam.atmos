import { readFileSync, readdirSync } from "node:fs";
import { Client } from "@neondatabase/serverless";
import { pathToFileURL } from "node:url";
export async function migrate(
  exec: (s: string) => Promise<unknown>,
  includeCatalog = false,
) {
  await exec("create table if not exists migrations(version text primary key)");
  for (const file of readdirSync("db")
    .filter((x) => /^\d+\.sql$/.test(x))
    .sort()) {
    // Preserve the existing version identifier for databases already seeded.
    if (file === "002.sql" && !includeCatalog) continue;
    await exec(`do $migration$ begin
if not exists(select from migrations where version='${file}') then
${readFileSync("db/" + file, "utf8")}
insert into migrations values ('${file}');
end if; end $migration$;`);
  }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.DATABASE_URL) throw Error("DATABASE_URL required");
  const c = new Client(process.env.DATABASE_URL);
  await c.connect();
  try {
    await migrate((s) => c.query(s), process.argv.includes("--with-catalog"));
  } finally {
    await c.end();
  }
}
