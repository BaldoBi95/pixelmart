"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/components/supabaseClient";

export default function AuthPanel({ onToken, onUserName }: { onToken: (t: string | null) => void; onUserName: (n: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<string>("");
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const token = data.session?.access_token ?? null;
      onToken(token);
      setLoggedIn(!!token);
      const name = data.session?.user?.email?.split("@")[0] ?? "User";
      onUserName(name);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const token = session?.access_token ?? null;
      onToken(token);
      setLoggedIn(!!token);
      const name = session?.user?.email?.split("@")[0] ?? "User";
      onUserName(name);
    });

    return () => sub.subscription.unsubscribe();
  }, [onToken, onUserName]);

  async function signUp() {
    setStatus("");
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) setStatus(error.message);
    else setStatus("Account creato. Controlla la mail se la conferma è attiva in Supabase.");
  }

  async function signIn() {
    setStatus("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setStatus(error.message);
  }

  async function signOut() {
    setStatus("");
    await supabase.auth.signOut();
  }

  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
      <div className="text-sm font-semibold">Account</div>
      <div className="mt-2 text-xs text-white/60">
        Necessario per acquistare e gestire i tuoi pixel.
      </div>

      {!loggedIn ? (
        <div className="mt-3 grid gap-2">
          <input className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm outline-none"
            placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm outline-none"
            placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <div className="mt-1 flex gap-2">
            <button onClick={signIn} className="rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-black hover:bg-white/90">Login</button>
            <button onClick={signUp} className="rounded-2xl bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15">Registrati</button>
          </div>
          {status ? <div className="text-xs text-white/70">{status}</div> : null}
        </div>
      ) : (
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="text-xs text-white/70">Sei loggato.</div>
          <button onClick={signOut} className="rounded-2xl bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15">Logout</button>
        </div>
      )}
    </div>
  );
}
