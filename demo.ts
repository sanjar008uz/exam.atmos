import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { migrate } from "./migrate";
import type { DB } from "./api/core";
import { app } from "./api/app";
export const config = {
  ORIGIN: "http://127.0.0.1:5173",
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
};
export async function demo(path?: string) {
  const pg = new PGlite({ dataDir: path, extensions: { pgcrypto } });
  await migrate((s) => pg.exec(s), true);
  const db: DB = {
    batch: (statements) =>
      db.tx(async (q) => {
        const rows = [];
        for (const [sql, ...args] of statements)
          rows.push(await q(sql, ...args));
        return rows;
      }),
    tx: (fn) =>
      pg.transaction((t) =>
        fn(
          async (s, ...args) =>
            (await t.query<Record<string, any>>(s, args)).rows,
        ),
      ),
  };
  const api = app(() => db, true);
  async function post(url: string, data: unknown, cookie = "") {
    return api.request(
      "/api/" + url,
      {
        method: "POST",
        headers: {
          Origin: config.ORIGIN,
          "Content-Type": "application/json",
          cookie,
        },
        body: JSON.stringify(data),
      },
      config,
    );
  }
  if (!(await pg.query("select from sources limit 1")).rows.length) {
    const cookie = (await post("local/admin", {})).headers
      .get("set-cookie")!
      .split(";")[0];
    const { id: source } = (await (
      await post(
        "admin/catalog/sources",
        {
          name: "DEMO",
          category: "DEMO",
          citation: "Exam Atmos · DEMO",
          active: true,
        },
        cookie,
      )
    ).json()) as any;
    const [{ id: subject }] = await db.tx((q) =>
      q("select id from subjects where name='Amaliy matematika'"),
    );
    for (const n of [2, 3, 4, 5, 6]) {
      const { id } = (await (
        await post(
          "admin/question",
          {
            subject,
            source,
            topic: "DEMO",
            body: "DEMO · $x^2 = " + n * n + "$, $x>0$. $x$ ni toping.",
            options: [n, n + 1, n - 1, n + 2].map(String),
            correct: 1,
            shuffle: true,
            explanation: "Musbat kvadrat ildiz " + n + " ga teng.",
          },
          cookie,
        )
      ).json()) as any;
      if (
        !id ||
        !(
          await post(
            "admin/review",
            { id, revision: 1, status: "approved" },
            cookie,
          )
        ).ok
      )
        throw Error("DEMO seed failed");
    }
  }
  return { api, pg, db };
}
