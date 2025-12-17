import Stripe from "stripe";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2025-01-27.acacia" as any,
});

type Pixel = { x: number; y: number; color?: string; link?: string };

export async function POST(req: Request) {
  try {
    const auth = req.headers.get("authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
    if (!token) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false } }
    );

    const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !userData?.user) return NextResponse.json({ error: "Invalid session" }, { status: 401 });
    const userId = userData.user.id;

    const body = await req.json();
    const pixels = (body?.pixels || []) as Pixel[];
    if (!Array.isArray(pixels) || pixels.length < 1) {
      return NextResponse.json({ error: "No pixels selected" }, { status: 400 });
    }
    if (pixels.length > 5000) {
      return NextResponse.json({ error: "Too many pixels in one checkout (max 5000)" }, { status: 400 });
    }

    // Basic pricing: 1€ per pixel (edit later if you want dynamic pricing)
    const unitAmount = 100; // cents
    const amount = unitAmount * pixels.length;

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: "eur",
            product_data: { name: "PixelMart pixels" },
            unit_amount: unitAmount,
          },
          quantity: pixels.length,
        },
      ],
      success_url: `${process.env.NEXT_PUBLIC_SITE_URL}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.NEXT_PUBLIC_SITE_URL}/cancel`,
      metadata: {
        user_id: userId,
        pixels: JSON.stringify(pixels.map((p) => ({ x: p.x, y: p.y, color: p.color, link: p.link }))),
      },
    });

    // Save order pending
    const { error: insErr } = await supabaseAdmin.from("orders").insert({
      stripe_session_id: session.id,
      user_id: userId,
      amount_cents: amount,
      status: "pending",
    });
    if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });

    return NextResponse.json({ url: session.url });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 });
  }
}
