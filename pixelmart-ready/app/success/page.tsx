"use client";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

export default function Success() {
  const sp = useSearchParams();
  const sid = sp.get("session_id");
  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center px-6">
      <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-white/5 p-6">
        <div className="text-xl font-semibold">Pagamento completato ✅</div>
        <div className="mt-2 text-sm text-white/70">
          Il tuo ordine è stato confermato. I pixel verranno assegnati dal webhook Stripe.
        </div>
        {sid ? <div className="mt-4 rounded-2xl bg-black/30 p-3 text-xs text-white/70">Session: {sid}</div> : null}
        <Link className="mt-5 inline-flex rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-black hover:bg-white/90" href="/">
          Torna alla griglia
        </Link>
      </div>
    </div>
  );
}
