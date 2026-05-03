import { Router, type IRouter } from "express";
import healthRouter from "./health";
import contactsRouter from "./contacts";
import csvRouter from "./csv";
import aiRouter from "./ai";
import dashboardRouter from "./dashboard";
import accountRouter from "./account";
import billingRouter from "./billing";

const router: IRouter = Router();

router.use(healthRouter);
// Billing must be mounted FIRST so the unauthenticated Stripe webhook
// (POST /billing/webhook) is matched before any other router applies its
// global requireAuth middleware. The webhook handler is registered before
// billingRouter's own requireAuth, so it is reachable without a Clerk
// session; /billing/checkout still requires auth via billingRouter's own
// middleware.
router.use(billingRouter);
router.use(accountRouter);
// CSV import/export must come before contactsRouter so that
// `/contacts/export` is not shadowed by `/contacts/:id`.
router.use(csvRouter);
router.use(aiRouter);
router.use(contactsRouter);
router.use(dashboardRouter);

export default router;
