const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env ${k}`);
  return v;
};

export type Config = ReturnType<typeof loadConfig>;

export function loadConfig() {
  const baseUrl = need("BASE_URL").replace(/\/$/, "");
  return {
    port: Number(process.env.PORT ?? 3000),
    dbPath: process.env.DATABASE_PATH ?? "./data/bkgen.db",
    webDir: process.env.WEB_DIR ?? "../web/dist",
    baseUrl,
    secure: baseUrl.startsWith("https:"),
    sessionSecret: need("SESSION_SECRET"),
    oidcIssuer: need("OIDC_ISSUER"),
    oidcClientId: need("OIDC_CLIENT_ID"),
    oidcClientSecret: need("OIDC_CLIENT_SECRET"),
  };
}
