import { useEffect, useState } from "react";
import { Button } from "@grass-ds/react/button";
import { api } from "./api";
import { BookEditor } from "./BookEditor";

export function App() {
  const [user, setUser] = useState<{ email: string; name: string } | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  useEffect(() => void api.me().then(setUser, () => setUser(null)), []);

  if (user === undefined) return <p className="center">Loading…</p>;
  if (!user)
    return (
      <div className="center">
        <h1>bkgen</h1>
        <Button as="a" href="/api/auth/login">Sign in with Garmr</Button>
      </div>
    );
  if (editing) return <BookEditor onBack={() => setEditing(false)} />;
  return (
    <div className="center">
      <h1>bkgen</h1>
      <p>{user.name}</p>
      <Button onClick={() => setEditing(true)}>Create a book</Button>
      {" "}
      <Button variant="secondary" onClick={() => api.logout().then(() => setUser(null))}>Sign out</Button>
    </div>
  );
}
