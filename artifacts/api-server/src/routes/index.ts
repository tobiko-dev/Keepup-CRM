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
router.use(accountRouter);
// CSV import/export must come before contactsRouter so that
// `/contacts/export` is not shadowed by `/contacts/:id`.
router.use(csvRouter);
router.use(aiRouter);
router.use(contactsRouter);
router.use(dashboardRouter);
router.use(billingRouter);

export default router;
