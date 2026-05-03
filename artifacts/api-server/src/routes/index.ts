import { Router, type IRouter } from "express";
import healthRouter from "./health";
import contactsRouter from "./contacts";
import dashboardRouter from "./dashboard";
import accountRouter from "./account";
import billingRouter from "./billing";

const router: IRouter = Router();

router.use(healthRouter);
router.use(accountRouter);
router.use(contactsRouter);
router.use(dashboardRouter);
router.use(billingRouter);

export default router;
