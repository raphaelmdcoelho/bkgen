import { useEffect, useState } from "react";
import { Button } from "@grass-ds/react/button";
import { api } from "./api";
import { BookEditor } from "./BookEditor";
import { SizePicker, type Size } from "./SizePicker";

export function App() {
  const [user, setUser] = useState<{ email: string; name: string } | null | undefined>(undefined);
  const [picking, setPicking] = useState(false);
  const [size, setSize] = useState<Size | null>(null);
  useEffect(() => void api.me().then(setUser, () => setUser(null)), []);

  if (user === undefined) return <p className="center">Loading…</p>;
  if (!user)
    return (
      <div className="center">
        <img src="/bkgen-logo.png" alt="bkgen" height={120} />
        <Button as="a" href="/api/auth/login">Sign in with Garmr</Button>
      </div>
    );
  if (size) return <BookEditor size={size} onBack={() => setSize(null)} />;
  if (picking) return <SizePicker onPick={setSize} onBack={() => setPicking(false)} />;
  return (
    <div className="center">
      <img src="/bkgen-logo.png" alt="bkgen" height={120} />
      <p>{user.name}</p>
      <div className="actions">
        <Button onClick={() => setPicking(true)}>Create a book</Button>
        <Button variant="secondary" onClick={() => api.logout().then(() => setUser(null))}>Sign out</Button>
      </div>
    </div>
  );
}
