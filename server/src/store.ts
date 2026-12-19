// The only thing the app knows about persistence. Swap the database by writing another implementation of Store.
export type User = { id: number; sub: string; email: string; name: string };

export interface Store {
  upsertUser(u: Omit<User, "id">): Promise<User>;
  createSession(userId: number, expiresAt: number): Promise<string>;
  userForSession(id: string, now: number): Promise<User | undefined>;
  deleteSession(id: string): Promise<void>;
  // In-flight logins (PKCE state): the browser holds only the returned random id. takeLogin is single-use.
  createLogin(data: string, expiresAt: number): Promise<string>;
  takeLogin(id: string, now: number): Promise<string | undefined>;
}
