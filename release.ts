// Only the provisioned production Workers Build can migrate the existing site.
// Never seed, reset, or run application DDL in the request handler.
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { pathToFileURL } from "node:url";
export function upgradeSQL() {
  return `do $release$ begin
    perform pg_advisory_xact_lock(44950704);
    if not exists(select from migrations where version='004.sql') then
      perform i.source_name, i.citation from items i limit 0;
      ${readFileSync("db/004.sql", "utf8")}
      insert into migrations(version) values ('004.sql');
    end if;
    perform u.preferences,a.mode,a.rules,a.topic from users u, attempts a limit 0;
    end $release$;`;
}
const { WORKERS_CI_BRANCH, DATABASE_URL, MIGRATION_DATABASE_URL } = process.env;
if (
  WORKERS_CI_BRANCH === "main" &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const raw = (MIGRATION_DATABASE_URL || DATABASE_URL || "").trim();
  const uri =
    raw.match(/^(?:psql\s+)?(['"])(postgres(?:ql)?:\/\/[^\s'"]+)\1$/)?.[2] ??
    raw;
  try {
    if (!uri) throw new Error();
    const db = neon(uri, {
      fetchOptions: { signal: AbortSignal.timeout(25000) },
    });
    await db.query(upgradeSQL(), []);
    console.info("Exam Atmos database 004 ready");
  } catch {
    console.error(
      "Database release 004 failed. Check the Workers Build migration connection and schema permissions.",
    );
    process.exitCode = 1;
  }
}
