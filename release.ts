// Explicit migration for pre-existing Exam Atmos installations. No catalog or demo data.
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { pathToFileURL } from "node:url";
export function upgradeSQL() {
  return `do $release$ begin
    perform pg_advisory_xact_lock(44950704);
    if not exists(select from pg_attribute where attrelid='items'::regclass and attname='source_name' and not attisdropped) then
      ${readFileSync("db/003.sql", "utf8")}
    end if;
    insert into migrations(version) values ('003.sql') on conflict do nothing;
    if not exists(select from migrations where version='004.sql') then
      perform i.source_name, i.citation from items i limit 0;
      ${readFileSync("db/004.sql", "utf8")}
      insert into migrations(version) values ('004.sql');
    end if;
    perform u.preferences,a.mode,a.rules,a.topic from users u, attempts a limit 0;
    if not exists(select from migrations where version='005.sql') then
      ${readFileSync("db/005.sql", "utf8")}
      insert into migrations(version) values ('005.sql');
    end if;
    perform student,password_hash,recovery_digest from account_credentials limit 0;
    if not exists(select from migrations where version='006.sql') then
      ${readFileSync("db/006.sql", "utf8")}
      insert into migrations(version) values ('006.sql');
    end if;
    perform bank from catalog limit 0;
    if not exists(select from migrations where version='007.sql') then
      ${readFileSync("db/007.sql", "utf8")}
      insert into migrations(version) values ('007.sql');
    end if;
    if not exists(select from migrations where version='008.sql') then
      ${readFileSync("db/008.sql", "utf8")}
      insert into migrations(version) values ('008.sql');
    end if;
    end $release$;`;
}
const { MIGRATION_DATABASE_URL } = process.env;
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const raw = (MIGRATION_DATABASE_URL || "").trim();
  const uri =
    raw.match(/^(?:psql\s+)?(['"])(postgres(?:ql)?:\/\/[^\s'"]+)\1$/)?.[2] ??
    raw;
  try {
    if (!uri) throw new Error();
    const db = neon(uri, {
      fetchOptions: { signal: AbortSignal.timeout(25000) },
    });
    await db.query(upgradeSQL(), []);
    console.info("Exam Atmos database 008 ready");
  } catch {
    console.error(
      "Database release 008 failed. Check MIGRATION_DATABASE_URL and schema permissions.",
    );
    process.exitCode = 1;
  }
}

