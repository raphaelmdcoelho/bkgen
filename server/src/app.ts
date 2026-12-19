import { existsSync } from "node:fs";
import { resolve } from "node:path";
import fastifyCookie from "@fastify/cookie";
import fastifyStatic from "@fastify/static";
import Fastify from "fastify";
import type { Config } from "./config.ts";
import type { Oidc, Pending } from "./oidc.ts";
import type { Store } from "./store.ts";

const SESSION_MS = 8 * 3600_000;
export async function buildApp(store: Store, cfg: Config, oidc: Oidc, now = () => Date.now()) {
  const app = Fastify({ logger: true, trustProxy: true, bodyLimit: 5_000_000 });
  await app.register(fastifyCookie, { secret: cfg.sessionSecret });
  const cookie = { httpOnly: true, sameSite: "lax", secure: cfg.secure, path: "/", signed: true } as const;

  const userOf = async (req: { cookies: Record<string, string | undefined>; unsignCookie(v: string): { valid: boolean; value: string | null } }) => {
    const raw = req.cookies.sid && req.unsignCookie(req.cookies.sid);
    return raw && raw.valid && raw.value ? store.userForSession(raw.value, now()) : undefined;
  };

  app.get("/health", async () => ({ ok: true }));

  app.get("/api/auth/login", async (_req, reply) => {
    const { url, pending } = await oidc.start();
    return reply.setCookie("oidc", JSON.stringify(pending), { ...cookie, maxAge: 600 }).redirect(url);
  });

  app.get("/api/auth/callback", async (req, reply) => {
    const raw = req.cookies.oidc && req.unsignCookie(req.cookies.oidc);
    reply.clearCookie("oidc", { path: "/" });
    if (!raw || !raw.valid || !raw.value) return reply.code(400).send("Sign-in expired. Go back and try again.");
    let who;
    try {
      who = await oidc.finish(new URL(req.url, cfg.baseUrl), JSON.parse(raw.value) as Pending);
    } catch (e) {
      req.log.warn(e, "oidc callback failed"); // includes access_denied: the user has no Access to this app in Garmr
      return reply.code(401).send("Sign-in failed or you do not have access to this app.");
    }
    const user = await store.upsertUser(who);
    const sid = await store.createSession(user.id, now() + SESSION_MS);
    return reply.setCookie("sid", sid, { ...cookie, maxAge: SESSION_MS / 1000 }).redirect("/");
  });

  // Ends this app's session only; Garmr has no single logout, so signing in again may be instant.
  app.post("/api/auth/logout", async (req, reply) => {
    const raw = req.cookies.sid && req.unsignCookie(req.cookies.sid);
    if (raw && raw.valid && raw.value) await store.deleteSession(raw.value);
    return reply.clearCookie("sid", { path: "/" }).code(204).send();
  });

  app.get("/api/me", async (req, reply) => {
    const user = await userOf(req);
    return user ? { email: user.email, name: user.name } : reply.code(401).send({ error: "unauthenticated" });
  });

  const web = resolve(cfg.webDir);
  if (existsSync(web)) {
    await app.register(fastifyStatic, { root: web });
    app.setNotFoundHandler((req, reply) => (req.method === "GET" && !req.url.startsWith("/api/") ? reply.sendFile("index.html") : reply.code(404).send({ error: "not found" })));
  }
  return app;
}
