import assert from "node:assert/strict";
import { test } from "node:test";
import { buildApp } from "../src/app.ts";
import type { Config } from "../src/config.ts";
import { sqliteStore } from "../src/sqlite-store.ts";

const cfg = { port: 0, dbPath: ":memory:", webDir: "/nonexistent", baseUrl: "http://localhost", secure: false, oidcIssuer: "", oidcClientId: "", oidcClientSecret: "" } satisfies Config;
const fake = {
  async start() { return { url: "http://garmr/auth", pending: { state: "s", verifier: "v", nonce: "n" } }; },
  async finish() { return { sub: "ana", email: "ana@x.com", name: "Ana" }; },
};

async function login() {
  const app = await buildApp(sqliteStore(":memory:"), cfg, fake);
  const start = await app.inject("/api/auth/login");
  assert.equal(start.statusCode, 302);
  const oidc = start.cookies.find((c) => c.name === "oidc")!;
  const cb = await app.inject({ url: "/api/auth/callback?code=x", cookies: { oidc: oidc.value } });
  assert.equal(cb.statusCode, 302);
  return { app, cookies: { sid: cb.cookies.find((c) => c.name === "sid")!.value } };
}

test("/api/me requires a session", async () => {
  const app = await buildApp(sqliteStore(":memory:"), cfg, fake);
  assert.equal((await app.inject("/api/me")).statusCode, 401);
});

test("callback without the signed login cookie is refused", async () => {
  const app = await buildApp(sqliteStore(":memory:"), cfg, fake);
  assert.equal((await app.inject("/api/auth/callback?code=x")).statusCode, 400);
});

test("login, /api/me, logout", async () => {
  const { app, cookies } = await login();
  assert.deepEqual((await app.inject({ url: "/api/me", cookies })).json(), { email: "ana@x.com", name: "Ana" });
  await app.inject({ method: "POST", url: "/api/auth/logout", cookies });
  assert.equal((await app.inject({ url: "/api/me", cookies })).statusCode, 401);
});

test("a login state cookie works once", async () => {
  const app = await buildApp(sqliteStore(":memory:"), cfg, fake);
  const oidc = (await app.inject("/api/auth/login")).cookies.find((c) => c.name === "oidc")!;
  const cb = () => app.inject({ url: "/api/auth/callback?code=x", cookies: { oidc: oidc.value } });
  assert.equal((await cb()).statusCode, 302);
  assert.equal((await cb()).statusCode, 400);
});
