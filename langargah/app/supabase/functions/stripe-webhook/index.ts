// Deploy: supabase functions deploy stripe-webhook --no-verify-jwt
import Stripe from "npm:stripe@14";
import { createClient } from "npm:@supabase/supabase-js@2";
const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!);
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

Deno.serve(async (req) => {
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      await req.text(), req.headers.get("stripe-signature")!, Deno.env.get("STRIPE_WEBHOOK_SECRET")!);
  } catch { return new Response("bad signature", { status: 400 }); }

  if (event.type === "checkout.session.completed") {
    const s = event.data.object as Stripe.Checkout.Session;
    const { user_id, kind, listing_id } = s.metadata ?? {};
    if (kind === "single" && user_id && listing_id) {
      await admin.from("contact_views").upsert({
        trader_id: user_id, listing_id, source: "purchase",
        month: new Date().toISOString().slice(0, 7) + "-01" });
    }
  }
  if (event.type.startsWith("customer.subscription.")) {
    const sub = event.data.object as Stripe.Subscription;
    const user_id = sub.metadata?.user_id;
    if (user_id) await admin.from("subscriptions").upsert({
      user_id, status: sub.status, stripe_customer_id: String(sub.customer),
      current_period_end: new Date(sub.current_period_end * 1000).toISOString() });
  }
  return new Response("ok");
});
