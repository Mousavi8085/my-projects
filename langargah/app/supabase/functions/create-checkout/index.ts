// Deploy: supabase functions deploy create-checkout
import Stripe from "npm:stripe@14";
import { createClient } from "npm:@supabase/supabase-js@2";
const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!);
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const supa = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return new Response("unauthorized", { status: 401, headers: cors });
  const { kind, listingId, returnUrl } = await req.json();
  const meta = { user_id: user.id, kind, listing_id: listingId ?? "" };
  const session = kind === "subscription"
    ? await stripe.checkout.sessions.create({
        mode: "subscription", line_items: [{ price: Deno.env.get("STRIPE_PRICE_SUB")!, quantity: 1 }],
        metadata: meta, subscription_data: { metadata: meta },
        success_url: `${returnUrl}?paid=1`, cancel_url: returnUrl, customer_email: user.email })
    : await stripe.checkout.sessions.create({
        mode: "payment",
        line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: 200, product_data: { name: "Vessel contact number" } } }],
        metadata: meta, success_url: `${returnUrl}?paid=1`, cancel_url: returnUrl, customer_email: user.email });
  return new Response(JSON.stringify({ url: session.url }), { headers: { ...cors, "Content-Type": "application/json" } });
});
