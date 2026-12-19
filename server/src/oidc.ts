import * as client from "openid-client";
import type { Config } from "./config.ts";

export type Identity = { sub: string; email: string; name: string };
/** What must survive the round trip to Garmr; kept in a short-lived signed cookie. */
export type Pending = { state: string; verifier: string; nonce: string };

export interface Oidc {
  start(): Promise<{ url: string; pending: Pending }>;
  finish(currentUrl: URL, pending: Pending): Promise<Identity>;
}

export function garmrOidc(cfg: Config): Oidc {
  const redirect_uri = `${cfg.baseUrl}/api/auth/callback`;
  let cached: Promise<client.Configuration> | undefined;
  // Discovered lazily so the app boots even when Garmr is down; a failed discovery is retried on the next login.
  const config = () =>
    (cached ??= client.discovery(new URL(cfg.oidcIssuer), cfg.oidcClientId, undefined, client.ClientSecretBasic(cfg.oidcClientSecret)).catch((e) => {
      cached = undefined;
      throw e;
    }));

  return {
    async start() {
      const c = await config();
      const verifier = client.randomPKCECodeVerifier();
      const pending = { state: client.randomState(), verifier, nonce: client.randomNonce() };
      const url = client.buildAuthorizationUrl(c, {
        redirect_uri,
        scope: "openid email profile",
        code_challenge: await client.calculatePKCECodeChallenge(verifier),
        code_challenge_method: "S256",
        state: pending.state,
        nonce: pending.nonce,
      });
      return { url: url.href, pending };
    },
    async finish(currentUrl, p) {
      const tokens = await client.authorizationCodeGrant(await config(), currentUrl, {
        pkceCodeVerifier: p.verifier,
        expectedState: p.state,
        expectedNonce: p.nonce,
        idTokenExpected: true,
      });
      const c = tokens.claims()!;
      const email = String(c.email ?? "");
      return { sub: c.sub, email, name: String(c.name ?? email) };
    },
  };
}
