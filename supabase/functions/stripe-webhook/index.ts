import { admin, API_PLAN_QUOTAS, API_PRODUCT_PLANS, json, PRODUCT_TIERS, stripe } from "../_shared/billing.ts";

// Only Stripe-signed events may change a customer's plan.
Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) return json({ error: "Unauthorized" }, 401);
  const stripeClient = stripe();
  let event;
  try {
    event = await stripeClient.webhooks.constructEventAsync(await req.text(), signature, secret);
  } catch {
    return json({ error: "Invalid signature" }, 400);
  }

  try {
    if (!event.type.startsWith("customer.subscription.")) return json({ received: true });
    const subscription = event.data.object as any;
    const db = admin();
    const customer = String(subscription.customer);
    let userId: string | null = subscription.metadata?.user_id ?? null;
    if (!userId) {
      const [{ data: main }, { data: api }] = await Promise.all([
        db.from("subscriptions").select("user_id").eq("stripe_customer_id", customer).maybeSingle(),
        db.from("api_subscriptions").select("user_id").eq("stripe_customer_id", customer).maybeSingle(),
      ]);
      userId = main?.user_id ?? api?.user_id ?? null;
    }
    if (!userId) return json({ received: true, skipped: "unknown customer" });

    const item = subscription.items?.data?.[0];
    const product = String(item?.price?.product);
    const active = (subscription.status === "active" || subscription.status === "trialing") && event.type !== "customer.subscription.deleted";
    const now = new Date();
    const start = item?.current_period_start ?? subscription.current_period_start;
    const end = item?.current_period_end ?? subscription.current_period_end;
    const periodStart = new Date(start * 1000).toISOString();
    const periodEnd = new Date(end * 1000).toISOString();

    const apiProduct = API_PRODUCT_PLANS[product];
    if (apiProduct) {
      const plan = active ? apiProduct : "free";
      const config = API_PLAN_QUOTAS[plan];
      const { error } = await db.from("api_subscriptions").upsert({
        user_id: userId,
        plan,
        status: active ? subscription.status : "canceled",
        stripe_customer_id: customer,
        stripe_subscription_id: active ? subscription.id : null,
        current_period_start: active ? periodStart : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString(),
        current_period_end: active ? periodEnd : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString(),
      });
      if (error) throw error;
      const { error: keyError } = await db.from("api_keys").update({ monthly_quota: config.quota, rate_per_minute: config.rpm }).eq("user_id", userId);
      if (keyError) throw keyError;
      return json({ received: true });
    }

    const tier = PRODUCT_TIERS[product];
    if (!tier) return json({ received: true, skipped: "unknown product" });
    const row = active && tier
      ? { user_id: userId, tier, status: subscription.status, stripe_customer_id: customer, stripe_subscription_id: subscription.id, current_period_start: periodStart, current_period_end: periodEnd }
      : { user_id: userId, tier: "free", status: "active", stripe_customer_id: customer, stripe_subscription_id: null,
          current_period_start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString(),
          current_period_end: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString() };
    const { error } = await db.from("subscriptions").upsert(row);
    if (error) throw error;
    return json({ received: true });
  } catch (error) {
    console.error("[stripe-webhook]", error);
    return json({ error: "Processing failed" }, 500);
  }
});
