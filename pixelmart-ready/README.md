# PixelMart (Ready-to-deploy) — DB + Account + Stripe

Questo progetto è pronto per essere pubblicato su Vercel.
Tu devi solo:
1) creare Supabase (DB+Auth) e incollare il file `SUPABASE.sql` + le tabelle
2) creare Stripe + Webhook
3) mettere le variabili ENV su Vercel

## 1) Avvio in locale
```bash
npm install
cp .env.example .env.local
npm run dev
```

## 2) Supabase
- Crea un progetto su Supabase
- In SQL Editor:
  - incolla lo schema tabelle (vedi istruzioni chat) oppure creale manualmente
  - incolla `SUPABASE.sql` (funzione claim_pixels)
- Abilita Auth (Email/Password)
- Imposta (opzionale) email confirmation

**RLS**: per MVP puoi tenerla semplice.
In produzione: abilita RLS e policies (select all, update own).

## 3) Stripe
- Crea un account Stripe
- Crea una webhook endpoint:
  - URL: https://TUO-DOMINIO/api/stripe/webhook
  - Event: checkout.session.completed
- Copia STRIPE_SECRET_KEY e STRIPE_WEBHOOK_SECRET e mettile in ENV.

## 4) Deploy su Vercel
- Metti questo progetto su GitHub
- Import su Vercel
- Aggiungi ENV:
  - NEXT_PUBLIC_SUPABASE_URL
  - NEXT_PUBLIC_SUPABASE_ANON_KEY
  - SUPABASE_SERVICE_ROLE_KEY
  - STRIPE_SECRET_KEY
  - STRIPE_WEBHOOK_SECRET
  - NEXT_PUBLIC_SITE_URL (il tuo dominio)

## Note importanti (MVP)
- Griglia 240x160: carica tutti i pixel (ok).
- Se aumenti la griglia, serve caricamento a "tile".
