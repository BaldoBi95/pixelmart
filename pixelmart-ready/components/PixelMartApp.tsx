"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShoppingCart,
  Search,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Sparkles,
  ShieldCheck,
  PaintBucket,
  Grid3X3,
  Info,
  X,
  RefreshCcw,
  Link as LinkIcon,
} from "lucide-react";
import AuthPanel from "@/components/AuthPanel";
import { supabase } from "@/components/supabaseClient";

// ---------- Config ----------
const GRID_W = 240;
const GRID_H = 160;
const BASE_PIXEL_PRICE_EUR = 1.0;

// --------- Helpers ----------
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const fmtEUR = (n: number) => new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(n);
const keyOf = (x: number, y: number) => `${x},${y}`;
const parseKey = (k: string) => {
  const [x, y] = k.split(",").map((t) => parseInt(t, 10));
  return { x, y };
};

function seededColor(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = (h ^ str.charCodeAt(i)) * 16777619;
  const hue = Math.abs(h) % 360;
  return `hsl(${hue} 65% 55%)`;
}

function Pill({ icon: Icon, title, desc }: any) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
      <div className="mt-0.5 rounded-xl bg-white/10 p-2">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <div className="text-sm font-semibold">{title}</div>
        <div className="text-xs text-white/70">{desc}</div>
      </div>
    </div>
  );
}

function Button({ children, onClick, variant = "primary", className = "", disabled = false, title }: any) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed";
  const styles =
    variant === "primary"
      ? "bg-white text-black hover:bg-white/90"
      : variant === "ghost"
        ? "bg-white/10 text-white hover:bg-white/15"
        : variant === "danger"
          ? "bg-red-500/90 text-white hover:bg-red-500"
          : "bg-white/10 text-white hover:bg-white/15";
  return (
    <button title={title} disabled={disabled} onClick={onClick} className={`${base} ${styles} ${className}`}>
      {children}
    </button>
  );
}

function Input({ value, onChange, placeholder, icon: Icon, className = "" }: any) {
  return (
    <div className={`flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 ${className}`}>
      {Icon ? <Icon className="h-4 w-4 text-white/70" /> : null}
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-transparent text-sm outline-none placeholder:text-white/40"
      />
    </div>
  );
}

function Modal({ open, onClose, title, children, footer }: any) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/70" onClick={onClose} />
          <motion.div
            className="relative w-[min(720px,92vw)] rounded-3xl border border-white/10 bg-zinc-950/90 p-5 shadow-2xl backdrop-blur"
            initial={{ y: 18, scale: 0.98, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 18, scale: 0.98, opacity: 0 }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-lg font-semibold">{title}</div>
              </div>
              <button onClick={onClose} className="rounded-2xl bg-white/10 p-2 hover:bg-white/15" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4">{children}</div>
            {footer ? <div className="mt-5 flex flex-wrap items-center justify-end gap-2">{footer}</div> : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

type PixelRow = {
  x: number;
  y: number;
  owner_id: string | null;
  color: string;
  link: string | null;
  updated_at: string;
};

export default function PixelMartApp() {
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const [me, setMe] = useState(() => ({
    id: "",
    name: "Guest",
    color: seededColor("Guest"),
  }));

  const [owned, setOwned] = useState<Record<string, any>>({});
  const [selected, setSelected] = useState<Set<string>>(() => new Set());

  const [paintColor, setPaintColor] = useState(() => me.color);
  const [pixelLink, setPixelLink] = useState("");

  const [search, setSearch] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  // viewport pan/zoom
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scale, setScale] = useState(3.0);
  const [offset, setOffset] = useState({ x: 28, y: 24 });
  const draggingRef = useRef({ on: false, startX: 0, startY: 0, ox: 0, oy: 0 });
  const selectingRef = useRef<{ on: boolean; start: any; last: any }>({ on: false, start: null, last: null });

  useEffect(() => {
    setPaintColor(me.color);
  }, [me.color]);

  // fetch grid data (all for MVP). For larger grids use tiling.
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from("pixels").select("*");
      if (error) return;
      const map: Record<string, any> = {};
      for (const r of (data || []) as PixelRow[]) {
        map[keyOf(r.x, r.y)] = {
          ownerId: r.owner_id,
          ownerName: r.owner_id ? "Owner" : "",
          color: r.color,
          link: r.link,
          ts: Date.parse(r.updated_at || "") || Date.now(),
        };
      }
      setOwned(map);
    })();
  }, []);

  // current auth user
  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user ?? null;
      setMe((p) => ({
        ...p,
        id: user?.id ?? "",
        name: user?.email?.split("@")[0] ?? "Guest",
        color: seededColor(user?.email?.split("@")[0] ?? "Guest"),
      }));
    })();
  }, [accessToken]);

  const selectedArr = useMemo(() => Array.from(selected), [selected]);

  const availableCount = useMemo(() => {
    let c = 0;
    for (const k of selectedArr) if (!owned[k]?.ownerId) c++;
    return c;
  }, [selectedArr, owned]);

  const totalPrice = useMemo(() => {
    let sum = 0;
    for (const k of selectedArr) {
      if (owned[k]?.ownerId) continue;
      const { x, y } = parseKey(k);
      const dx = (x - GRID_W / 2) / (GRID_W / 2);
      const dy = (y - GRID_H / 2) / (GRID_H / 2);
      const dist = Math.sqrt(dx * dx + dy * dy);
      const premium = clamp(1.25 - dist, 0.25, 1.0);
      const price = BASE_PIXEL_PRICE_EUR * (1 + premium * 0.35);
      sum += price;
    }
    return Math.round(sum * 100) / 100;
  }, [selectedArr, owned]);

  const stats = useMemo(() => {
    const total = GRID_W * GRID_H;
    const sold = Object.values(owned).filter((o: any) => o?.ownerId).length;
    return {
      total,
      sold,
      available: total - sold,
      soldPct: total === 0 ? 0 : Math.round((sold / total) * 1000) / 10,
    };
  }, [owned]);

  const filteredKeys = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null as Set<string> | null;

    const m = q.match(/^(\d{1,4})\s*[, ]\s*(\d{1,4})$/);
    if (m) {
      const x = clamp(parseInt(m[1], 10), 0, GRID_W - 1);
      const y = clamp(parseInt(m[2], 10), 0, GRID_H - 1);
      return new Set([keyOf(x, y)]);
    }

    const set = new Set<string>();
    for (const [k, v] of Object.entries(owned)) {
      const owner = String((v as any).ownerName || "").toLowerCase();
      const link = String((v as any).link || "").toLowerCase();
      if (owner.includes(q) || link.includes(q)) set.add(k);
    }
    return set;
  }, [search, owned]);

  // ---------- Canvas drawing ----------
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    let raf: number;
    const draw = () => {
      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      const rect = canvas.getBoundingClientRect();
      const w = Math.floor(rect.width * dpr);
      const h = Math.floor(rect.height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      ctx.fillStyle = "#07070a";
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(offset.x * dpr, offset.y * dpr);
      ctx.scale(scale * dpr, scale * dpr);

      const viewX0 = (-offset.x) / scale;
      const viewY0 = (-offset.y) / scale;
      const viewX1 = viewX0 + rect.width / scale;
      const viewY1 = viewY0 + rect.height / scale;
      const x0 = clamp(Math.floor(viewX0) - 2, 0, GRID_W - 1);
      const y0 = clamp(Math.floor(viewY0) - 2, 0, GRID_H - 1);
      const x1 = clamp(Math.ceil(viewX1) + 2, 0, GRID_W);
      const y1 = clamp(Math.ceil(viewY1) + 2, 0, GRID_H);

      ctx.fillStyle = "#0b0b12";
      ctx.fillRect(0, 0, GRID_W, GRID_H);

      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const k = keyOf(x, y);
          const o = owned[k];
          if (o?.ownerId) {
            ctx.fillStyle = o.color || "#5b7cfa";
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }

      if (filteredKeys) {
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = "#ffffff";
        for (const k of filteredKeys) {
          const { x, y } = parseKey(k);
          ctx.fillRect(x + 0.12, y + 0.12, 0.76, 0.76);
        }
        ctx.globalAlpha = 1;
      }

      if (selected.size) {
        ctx.globalAlpha = 0.9;
        for (const k of selected) {
          const { x, y } = parseKey(k);
          ctx.strokeStyle = "rgba(255,255,255,0.95)";
          ctx.lineWidth = 0.08;
          ctx.strokeRect(x + 0.06, y + 0.06, 0.88, 0.88);
        }
        ctx.globalAlpha = 1;
      }

      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.lineWidth = 0.08;
      ctx.strokeRect(0, 0, GRID_W, GRID_H);

      ctx.restore();
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [owned, selected, filteredKeys, offset, scale]);

  function toGridCoords(clientX: number, clientY: number) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left - offset.x) / scale;
    const y = (clientY - rect.top - offset.y) / scale;
    return { x, y };
  }

  function pickPixel(clientX: number, clientY: number) {
    const { x, y } = toGridCoords(clientX, clientY);
    const gx = clamp(Math.floor(x), 0, GRID_W - 1);
    const gy = clamp(Math.floor(y), 0, GRID_H - 1);
    return { gx, gy, k: keyOf(gx, gy) };
  }

  function handlePointerDown(e: any) {
    const canvas = canvasRef.current;
    canvas?.setPointerCapture?.(e.pointerId);

    const isSpace = e.button === 1 || e.buttons === 4;
    const isPan = isSpace || e.altKey || e.metaKey;

    if (isPan) {
      draggingRef.current = { on: true, startX: e.clientX, startY: e.clientY, ox: offset.x, oy: offset.y };
      return;
    }

    const p = pickPixel(e.clientX, e.clientY);
    selectingRef.current = { on: true, start: p, last: p };

    if (!e.shiftKey) setSelected(new Set([p.k]));
    else {
      setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(p.k)) next.delete(p.k);
        else next.add(p.k);
        return next;
      });
    }
  }

  function handlePointerMove(e: any) {
    if (draggingRef.current.on) {
      const dx = e.clientX - draggingRef.current.startX;
      const dy = e.clientY - draggingRef.current.startY;
      setOffset({ x: draggingRef.current.ox + dx, y: draggingRef.current.oy + dy });
      return;
    }

    if (selectingRef.current.on) {
      const p = pickPixel(e.clientX, e.clientY);
      const start = selectingRef.current.start;
      const last = selectingRef.current.last;
      if (!start) return;

      if (p.k !== last?.k) {
        selectingRef.current.last = p;

        if (!e.shiftKey) {
          const next = new Set<string>();
          const x0 = Math.min(start.gx, p.gx);
          const x1 = Math.max(start.gx, p.gx);
          const y0 = Math.min(start.gy, p.gy);
          const y1 = Math.max(start.gy, p.gy);
          for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) next.add(keyOf(x, y));
          setSelected(next);
        }
      }
    }
  }

  function handlePointerUp() {
    draggingRef.current.on = false;
    selectingRef.current.on = false;
  }

  function handleWheel(e: any) {
    e.preventDefault();
    const delta = -e.deltaY;
    const zoom = delta > 0 ? 1.08 : 0.92;
    const nextScale = clamp(scale * zoom, 1.2, 20);

    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    const gx = (cx - offset.x) / scale;
    const gy = (cy - offset.y) / scale;

    setScale(nextScale);
    setOffset({ x: cx - gx * nextScale, y: cy - gy * nextScale });
  }

  function centerView() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const s = clamp(Math.min(rect.width / GRID_W, rect.height / GRID_H) * 0.92, 1.2, 10);
    setScale(s);
    setOffset({ x: (rect.width - GRID_W * s) / 2, y: (rect.height - GRID_H * s) / 2 });
  }

  useEffect(() => {
    const t = setTimeout(() => centerView(), 50);
    return () => clearTimeout(t);
  }, []);

  async function buySelected() {
    if (!availableCount) return;
    if (!accessToken || !me.id) {
      alert("Devi fare login per acquistare.");
      return;
    }
    setCheckoutOpen(true);
  }

  async function confirmBuy() {
    if (!accessToken || !me.id) return;

    const pixels = selectedArr
      .map((k) => ({ ...parseKey(k), color: paintColor, link: pixelLink.trim() }))
      .filter((p) => !owned[keyOf(p.x, p.y)]?.ownerId);

    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ pixels }),
    });

    const data = await res.json();
    if (!res.ok) {
      alert(data?.error || "Errore checkout");
      setCheckoutOpen(false);
      return;
    }

    window.location.href = data.url;
  }

  async function paintOwned() {
    if (!accessToken || !me.id) {
      alert("Devi fare login per modificare i tuoi pixel.");
      return;
    }

    // Update only pixels you own (RLS policy enforces)
    const updates = selectedArr
      .map((k) => ({ ...parseKey(k) }))
      .filter((p) => owned[keyOf(p.x, p.y)]?.ownerId === me.id)
      .map((p) => ({ x: p.x, y: p.y, color: paintColor, link: pixelLink.trim() || null }));

    if (!updates.length) return;

    const { error } = await supabase.from("pixels").upsert(updates, { onConflict: "x,y" });
    if (error) {
      alert(error.message);
      return;
    }

    // refresh local map
    const { data } = await supabase.from("pixels").select("*");
    const map: Record<string, any> = {};
    for (const r of (data || []) as PixelRow[]) {
      map[keyOf(r.x, r.y)] = { ownerId: r.owner_id, color: r.color, link: r.link, ts: Date.parse(r.updated_at || "") || Date.now() };
    }
    setOwned(map);
  }

  function clearSelection() {
    setSelected(new Set());
  }

  function resetLocalSelectionOnly() {
    setSelected(new Set());
    setPixelLink("");
    setSearch("");
    centerView();
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -right-40 top-40 h-[520px] w-[520px] rounded-full bg-white/10 blur-3xl" />
      </div>

      <header className="sticky top-0 z-40 border-b border-white/10 bg-zinc-950/75 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-black shadow">
              <Grid3X3 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold">
                PixelMart <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/80">live</span>
              </div>
              <div className="text-xs text-white/60">Marketplace reale con DB + account + Stripe.</div>
            </div>
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <Input value={search} onChange={setSearch} placeholder="Search: x,y • owner • link" icon={Search} className="w-[320px]" />
            <Button variant="ghost" onClick={() => setInfoOpen(true)} title="How it works">
              <Info className="h-4 w-4" />
              Info
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 md:flex">
              <div className="h-3 w-3 rounded-full" style={{ background: me.color }} />
              <div className="text-xs text-white/80">{me.name}</div>
            </div>
            <Button variant="ghost" onClick={centerView} title="Fit to view">
              <Maximize2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl backdrop-blur">
            <div className="flex items-center gap-2 text-xs text-white/70">
              <Sparkles className="h-4 w-4" />
              Versione online pronta • DB condiviso • Login
            </div>
            <h1 className="mt-3 text-3xl font-semibold leading-tight">
              Buy pixels. Paint them. Link them.
              <span className="block text-white/70">Ogni pixel è un asset acquistabile.</span>
            </h1>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <Pill icon={ShieldCheck} title="Regole chiare" desc="I pixel venduti restano assegnati al proprietario." />
              <Pill icon={PaintBucket} title="Personalizza" desc="Colore + link (con moderazione futura)." />
            </div>

            <div className="mt-6 grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-xs text-white/60">Sold</div>
                <div className="mt-1 text-xl font-semibold">{stats.sold.toLocaleString("it-IT")}</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-xs text-white/60">Available</div>
                <div className="mt-1 text-xl font-semibold">{stats.available.toLocaleString("it-IT")}</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-xs text-white/60">Sold %</div>
                <div className="mt-1 text-xl font-semibold">{stats.soldPct}%</div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Button onClick={resetLocalSelectionOnly} variant="ghost">
                <RefreshCcw className="h-4 w-4" /> Reset view
              </Button>
              <Button onClick={clearSelection} variant="ghost" disabled={!selectedArr.length}>
                <X className="h-4 w-4" /> Clear selection
              </Button>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl backdrop-blur">
            <AuthPanel onToken={setAccessToken} onUserName={(n) => setMe((p) => ({ ...p, name: n, color: seededColor(n) }))} />

            <div className="mt-4 rounded-3xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold">Selection</div>
                  <div className="text-xs text-white/60">Click/drag per selezionare. Alt o tasto centrale per pan.</div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-xs text-white/70">
                  {selectedArr.length.toLocaleString("it-IT")} px
                </div>
              </div>

              <div className="mt-3 grid gap-3">
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs text-white/60">Estimated total</div>
                      <div className="mt-1 text-2xl font-semibold">{fmtEUR(totalPrice)}</div>
                    </div>
                    <Button onClick={buySelected} disabled={!availableCount}>
                      <ShoppingCart className="h-4 w-4" />
                      Buy
                    </Button>
                  </div>
                  <div className="mt-2 text-xs text-white/60">Checkout reale via Stripe (webhook assegna i pixel).</div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-semibold">Style & link</div>
                    <div className="flex items-center gap-2">
                      <input
                        aria-label="Color"
                        type="color"
                        value={paintColor}
                        onChange={(e) => setPaintColor(e.target.value)}
                        className="h-9 w-12 cursor-pointer rounded-xl border border-white/10 bg-transparent"
                      />
                      <Button variant="ghost" onClick={paintOwned} disabled={!selectedArr.length} title="Applica solo ai tuoi pixel">
                        <PaintBucket className="h-4 w-4" />
                        Apply
                      </Button>
                    </div>
                  </div>
                  <div className="mt-3">
                    <Input value={pixelLink} onChange={setPixelLink} placeholder="Link opzionale (https://...)" icon={LinkIcon} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-3xl border border-white/10 bg-white/5 p-4 shadow-xl backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3 px-2 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="text-sm font-semibold">The grid</div>
              <div className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/70">
                {GRID_W} × {GRID_H}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => setScale((s) => clamp(s * 1.12, 1.2, 20))} title="Zoom in">
                <ZoomIn className="h-4 w-4" />
              </Button>
              <Button variant="ghost" onClick={() => setScale((s) => clamp(s * 0.9, 1.2, 20))} title="Zoom out">
                <ZoomOut className="h-4 w-4" />
              </Button>
              <Button variant="ghost" onClick={centerView} title="Fit">
                <Maximize2 className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-3xl border border-white/10 bg-black">
            <canvas
              ref={canvasRef}
              className="h-full w-full touch-none"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onWheel={handleWheel}
            />
          </div>

          <div className="mt-4 md:hidden">
            <Input value={search} onChange={setSearch} placeholder="Search: x,y • owner • link" icon={Search} />
          </div>
        </div>

        <footer className="mt-8 pb-10 text-center text-xs text-white/50">
          MVP pronto. Per griglie grandi: caricamento a tile + indicizzazione + caching.
        </footer>
      </main>

      <Modal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        title="Checkout (Stripe)"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCheckoutOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirmBuy} disabled={!availableCount}>
              <ShoppingCart className="h-4 w-4" />
              Vai al pagamento
            </Button>
          </>
        }
      >
        <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
          <div className="text-sm font-semibold">Riepilogo</div>
          <div className="mt-3 space-y-2 text-sm text-white/80">
            <div className="flex items-center justify-between">
              <span>Pixels</span>
              <span className="font-semibold">{availableCount.toLocaleString("it-IT")}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Totale stimato</span>
              <span className="font-semibold">{fmtEUR(totalPrice)}</span>
            </div>
            <div className="mt-3 rounded-2xl bg-white/5 p-3 text-xs text-white/70">
              Dopo il pagamento, il webhook Stripe assegna i pixel sul DB.
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        title="Come si usa"
        footer={
          <Button variant="ghost" onClick={() => setInfoOpen(false)}>
            Close
          </Button>
        }
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
            <div className="text-sm font-semibold">Controlli</div>
            <ul className="mt-3 space-y-2 text-sm text-white/80">
              <li>• Click per selezionare</li>
              <li>• Drag per selezionare un rettangolo</li>
              <li>• Alt (o tasto centrale) per pan</li>
              <li>• Rotella per zoom</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
            <div className="text-sm font-semibold">Note</div>
            <div className="mt-3 text-sm text-white/80">
              Questo MVP carica tutti i pixel (ok per 240×160). Se aumenti la griglia, va fatto caricamento a “tile”.
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
