import { useEffect, useState } from "react";
import { api } from "./api";

export function App() {
  const [user, setUser] = useState<{ email: string; name: string } | null | undefined>(undefined);
  useEffect(() => void api.me().then(setUser, () => setUser(null)), []);

  if (user === undefined) return <p className="center">Loading…</p>;
  if (!user)
    return (
      <div className="center">
        <h1>bkgen</h1>
        <a className="btn primary" href="/api/auth/login">Sign in with Garmr</a>
      </div>
    );
  return (
    <div className="center">
      <h1>bkgen</h1>
      <p>{user.name}</p>
      <button onClick={() => api.logout().then(() => setUser(null))}>Sign out</button>
    </div>
  );
}
