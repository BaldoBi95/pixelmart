"use client";
import Link from "next/link";

export default function Cancel() {
  return (
    <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center px-6">
      <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-white/5 p-6">
        <div className="text-xl font-semibold">Pagamento annullato</div>
        <div className="mt-2 text-sm text-white/70">
          Nessun addebito effettuato. Puoi riprovare quando vuoi.
        </div>
        <Link className="mt-5 inline-flex rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-black hover:bg-white/90" href="/">
          Torna alla griglia
        </Link>
      </div>
    </div>
  );
}
