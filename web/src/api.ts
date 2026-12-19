export const api = {
  async me(): Promise<{ email: string; name: string } | null> {
    const r = await fetch("/api/me");
    return r.ok ? r.json() : null;
  },
  logout: () => fetch("/api/auth/logout", { method: "POST" }),
};
