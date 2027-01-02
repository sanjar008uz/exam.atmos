import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { ZodError } from "zod";
import { check, settings, type Env, type C, type DB } from "./core";
import * as auth from "./auth";
import * as passwordAuth from "./password";
import * as exams from "./exams";
import * as profile from "./profile";
import * as admin from "./admin";
import * as analytics from "./analytics";
import * as traffic from "./traffic";
import * as messages from "./notifications";
import { sharedCatalogSQL } from "./shared";
export function app(database: (c: C) => DB, local = false) {
  const api = new Hono<Env>().basePath("/api");
  api.onError((e, c) => {
    const status =
      e instanceof HTTPException
        ? e.status
        : e instanceof ZodError ||
            e instanceof SyntaxError ||
            ["23505", "23503", "22P02", "23514"].includes((e as any).code)
          ? 400
          : 500;
    if (status === 500 && c.req.path === "/api/auth/google/callback") {
      const check = c.var.loginStage ?? "CALLBACK";
      console.error("oauth_callback: failed", { check });
      return c.json({ error: 500, check }, 500);
    }
    return c.json({ error: status }, status);
  });
  api.use("*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    c.header("Referrer-Policy", "no-referrer");
    c.header("X-Robots-Tag", "noindex, nofollow");
    if (!["GET", "HEAD"].includes(c.req.method))
      check(
        c.req.header("Origin") === c.env.ORIGIN &&
          c.req.header("Content-Type") === "application/json",
        403,
      );
    c.set("db", database(c));
    await next();
  });
  api.use("*", bodyLimit({ maxSize: 512000 }));
  api.get("/mode", (c) => c.json({ local }));
  if (local)
    api.post("/local/:role", (c) => {
      const role = c.req.param("role");
      check(["student", "admin", "other"].includes(role));
      return auth.login(
        c,
        "local",
        role,
        "DEMO " + role,
        undefined,
        undefined,
        role === "admin" ? "admin" : "student",
      );
    });
  api.post("/auth/register", passwordAuth.register);
  api.post("/auth/login", passwordAuth.signIn);
  api.post("/auth/recover", passwordAuth.recover);
  api.get("/auth/google/start", auth.start);
  api.get("/auth/google/callback", auth.callback);
  api.post("/traffic", traffic.visit);
  api.use("*", async (c, next) => {
    await auth.authenticate(c);
    await next();
  });
  api.post("/auth/logout", auth.logout);
  api.get("/me", (c) => c.json(c.var.user));
  api.put("/profile", profile.update);
  api.delete("/profile", profile.remove);
  api.get("/summary", profile.summary);
  api.get("/notifications", messages.inbox);
  api.post("/notifications/:id/read", messages.read);
  api.get("/catalog", async (c) => {
    const [examTypes, universities, faculties, subjects, curriculum, sharedSubjects, blockedShared] = await c.var.db.batch(
      [
        ["select id,name from exam_types where active order by name"],
        ["select id,name from universities where active order by name"],
        [
          "select f.id,f.name,u.id university_id,u.name university,f.academic_source from faculties f join universities u on u.id=f.university join faculty_definitions d on d.id=f.definition where f.active and u.active and d.active order by f.name",
        ],
        [
          "select c.id,c.name,c.faculty,c.university,c.kind,s.faculty faculty_id,s.definition definition_id,s.kind kind_id,(c.available>0) ready,coalesce((select json_agg(t) from (select distinct topic from pool where subject=c.bank order by topic)t),'[]'::json) topics from catalog c join subjects s on s.id=c.id order by c.name,c.id",
        ],
        ["select a.id,a.faculty faculty_id,a.program,a.name,a.source from academic_curriculum a join faculties f on f.id=a.faculty join universities u on u.id=f.university join faculty_definitions d on d.id=f.definition where f.active and u.active and d.active order by a.program,a.name"],
        [sharedCatalogSQL],
        ["select faculty faculty_id,definition definition_id,kind kind_id from subjects where not active"],
      ],
    );
    return c.json({
      limits: settings(c),
      examTypes,
      universities,
      faculties,
      subjects,
      curriculum,
      sharedSubjects,
      blockedShared,
    });
  });
  api.get("/history", exams.history);
  api.post("/attempts", exams.create);
  api.get("/attempts/:id", exams.attempt);
  api.put("/attempts/:id/answers/:item", exams.attempt);
  api.post("/attempts/:id/submit", exams.attempt);
  api.use("/admin/*", async (c, next) => {
    check(c.var.user.role === "admin", 403);
    await next();
  });
  api.get("/admin/analytics", analytics.analytics);
  api.get("/admin/traffic", traffic.summary);
  api.get("/admin/notifications", messages.sent);
  api.post("/admin/notifications", messages.publish);
  api.get("/admin/users", analytics.users);
  api.get("/admin/attempts", analytics.attempts);
  api.get("/admin/data", admin.overview);
  api.post("/admin/catalog/:table", admin.catalog);
  api.post("/admin/definitions/:table", admin.definitions);
  api.post("/admin/link/:table", admin.link);
  api.post("/admin/question", admin.edit);
  api.post("/admin/review", admin.review);
  api.post("/admin/import", admin.batch);
  return api;
}

