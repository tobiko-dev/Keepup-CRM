import { Router, type IRouter, type NextFunction, type Request, type Response } from "express";
import express from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { requireAuth, type AuthedRequest } from "../lib/auth";

const router: IRouter = Router();

const PRICE_USD_CENTS = 3900;

router.post(
  "/billing/webhook",
  express.raw({ type: "application/json" }),
  async (req: Request, res: Response): Promise<void> => {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    const sig = req.headers["stripe-signature"];
    if (!stripeKey || !webhookSecret || !sig || typeof sig !== "string") {
      res.status(400).json({ error: "Webhook not configured" });
      return;
    }
    try {
      const Stripe = (await import("stripe")).default;
      const stripe = new Stripe(stripeKey);
      const event = stripe.webhooks.constructEvent(
        req.body as Buffer,
        sig,
        webhookSecret,
      );
      if (event.type === "checkout.session.completed") {
        const session = event.data.object as { metadata?: { userId?: string }; payment_status?: string };
        const userIdRaw = session.metadata?.userId;
        const userId = userIdRaw ? parseInt(userIdRaw, 10) : NaN;
        if (Number.isFinite(userId) && session.payment_status === "paid") {
          await db.update(usersTable).set({ lifetime: true }).where(eq(usersTable.id, userId));
        }
      }
      res.json({ received: true });
    } catch (err) {
      req.log.error({ err }, "Stripe webhook verification failed");
      res.status(400).json({ error: "Invalid webhook" });
    }
  },
);

router.use((req, res, next) => requireAuth(req, res, next as NextFunction));

router.post("/billing/checkout", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  if (user.lifetime) {
    res.status(400).json({ error: "Already a lifetime member" });
    return;
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    if (process.env.NODE_ENV === "production") {
      res.status(503).json({ error: "Billing is not yet configured" });
      return;
    }
    req.log.warn("STRIPE_SECRET_KEY not configured — granting lifetime locally for development demo");
    await db.update(usersTable).set({ lifetime: true }).where(eq(usersTable.id, userId));
    const proto = (req.headers["x-forwarded-proto"] as string | undefined) ?? "https";
    const host = req.headers["x-forwarded-host"] ?? req.headers.host;
    res.json({ url: `${proto}://${host}/app/account?upgraded=demo` });
    return;
  }

  try {
    const Stripe = (await import("stripe")).default;
    const stripe = new Stripe(stripeKey);
    const proto = (req.headers["x-forwarded-proto"] as string | undefined) ?? "https";
    const host = req.headers["x-forwarded-host"] ?? req.headers.host;
    const origin = `${proto}://${host}`;
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      customer_email: user.email ?? undefined,
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: "Keepup Lifetime",
              description: "Unlimited contacts, one-time purchase, yours forever.",
            },
            unit_amount: PRICE_USD_CENTS,
          },
          quantity: 1,
        },
      ],
      metadata: { userId: String(userId) },
      success_url: `${origin}/app/account?upgraded=1`,
      cancel_url: `${origin}/app/upgrade?canceled=1`,
    });
    if (!session.url) {
      res.status(500).json({ error: "Stripe did not return a checkout URL" });
      return;
    }
    res.json({ url: session.url });
  } catch (err) {
    req.log.error({ err }, "Stripe checkout failed");
    res.status(500).json({ error: "Could not create checkout session" });
  }
});

export default router;
