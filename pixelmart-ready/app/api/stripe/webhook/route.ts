import Stripe from "stripe";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2025-01-27.acacia" as any,
});

export async function POST(req: Request) {
  const sig = req.headers.get("stripe-signature");
  if (!sig) return NextResponse.json({ error: "Missing stripe-signature" }, { status: 400 });

  const body = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err: any) {
    return NextResponse.json({ error: `Webhook signature failed: ${err.message}` }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;

    const userId = session.metadata?.user_id;
    const pixelsRaw = session.metadata?.pixels;
    if (userId && pixelsRaw) {
      const pixels = JSON.parse(pixelsRaw) as { x: number; y: number; color?: string; link?: string }[];

      const supabaseAdmin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { persistSession: false } }
      );

      // Mark order as paid
      await supabaseAdmin.from("orders").update({ status: "paid" }).eq("stripe_session_id", session.id);

      // Claim pixels atomically via RPC (recommended).
      // If you didn't create the function, fallback to naive upsert (not recommended).
      const { error: rpcErr } = await supabaseAdmin.rpc("claim_pixels", {
        p_user_id: userId,
        p_pixels: pixels,
      });

      if (rpcErr) {
        // fallback naive upsert (may overwrite if misconfigured)
        for (const p of pixels) {
          await supabaseAdmin.from("pixels").upsert(
            {
              x: p.x,
              y: p.y,
              owner_id: userId,
              color: p.color ?? "#5b7cfa",
              link: p.link ?? null,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "x,y" }
          );
        }
      }
    }
  }

  return NextResponse.json({ received: true });
}
