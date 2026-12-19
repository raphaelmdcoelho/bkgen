import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { buildApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { garmrOidc } from "./oidc.ts";
import { sqliteStore } from "./sqlite-store.ts";

const cfg = loadConfig();
mkdirSync(dirname(cfg.dbPath), { recursive: true });
// The one line that names the database: replace sqliteStore with another Store to change it.
const app = await buildApp(sqliteStore(cfg.dbPath), cfg, garmrOidc(cfg));
await app.listen({ port: cfg.port, host: "0.0.0.0" });
