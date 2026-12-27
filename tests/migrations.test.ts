import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
test("schema installation leaves all application tables empty until explicit catalog seed", async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());
  const exec = (sql: string) => pg.exec(sql);
  await migrate(exec);
  await migrate(exec);
  const tables = await pg.query<{ tablename: string }>(
    "select tablename from pg_tables where schemaname='public' and tablename <> 'migrations'",
  );
  assert.equal(tables.rows.length, 11);
  for (const { tablename } of tables.rows) {
    assert.equal(
      (await pg.query("select 1 from " + tablename)).rows.length,
      0,
      tablename,
    );
  }
  await pg.exec(
    "insert into universities(name) values ('TEST');insert into exam_types(name) values ('TEST')",
  );
  await migrate(exec, true);
  await migrate(exec, true);
  assert.equal((await pg.query("select * from catalog")).rows.length, 5);
  assert.equal((await pg.query("select * from questions")).rows.length, 0);
});
