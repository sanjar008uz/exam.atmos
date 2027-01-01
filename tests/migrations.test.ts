import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { migrate } from "../migrate";
test("schema installation leaves all application tables empty until explicit catalog seed", async (t) => {
  const pg = new PGlite({ extensions: { pgcrypto } });
  t.after(() => pg.close());
  const exec = (sql: string) => pg.exec(sql);
  await migrate(exec);
  await migrate(exec);
  const tables = await pg.query<{ tablename: string }>(
    "select tablename from pg_tables where schemaname='public' and tablename <> 'migrations'",
  );
  assert.equal(tables.rows.length, 19);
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
import { readFileSync } from "node:fs";
import { upgradeSQL } from "../release";
test("production upgrade preserves old timed attempts and supports redeployment", async (t) => {
  const pg = new PGlite({ extensions: { pgcrypto } });
  t.after(() => pg.close());
  await pg.exec("create table migrations(version text primary key)");
  for (const f of ["001", "002", "003"])
    await pg.exec(readFileSync("db/" + f + ".sql", "utf8"));
  await pg.exec(`insert into users(provider,sub,name) values('google','demo','Test');
 insert into attempts(id,student,subject,total,minutes,points,expires)
 select gen_random_uuid(),u.id,s.id,10,40,1,now()+interval '40 minutes' from users u,subjects s limit 1`);
  await pg.query(upgradeSQL());
  await pg.query(upgradeSQL());
  assert.deepEqual(
    (await pg.query("select mode,total,minutes,rules from attempts")).rows,
    [{ mode: "legacy", total: 10, minutes: 40, rules: null }],
  );
  assert.equal((await pg.query("select * from users")).rows.length, 1);
});


test("reference seed is additive and idempotent", async t => {
 const pg=new PGlite({extensions:{pgcrypto}});t.after(()=>pg.close());
 await migrate(sql=>pg.exec(sql));
 const seed=readFileSync("db/reference-v23.sql","utf8");
 const universities=[...new Set([...seed.matchAll(/\('([^']*)','[^']*','https:\/\//g)].map(m=>m[1]))];
 for(const name of universities)await pg.query("insert into universities(name) values($1)",[name]);
 const [u]=(await pg.query<{id:string}>("select id from universities where name like 'TATU%'")).rows;
 const [f]=(await pg.query<{id:string}>("insert into faculties(university,name) values($1,'AKT sohasi Iqtisodiyot va Menejment') returning id",[u.id])).rows;
 await pg.exec(seed);await pg.exec(seed);
 assert.equal((await pg.query("select * from faculties")).rows.length,80);
 assert.equal((await pg.query("select * from academic_curriculum")).rows.length,56);
 assert.equal((await pg.query("select * from faculties where id=$1",[f.id])).rows.length,1);
 assert.equal((await pg.query("select * from catalog")).rows.length,0);
});
