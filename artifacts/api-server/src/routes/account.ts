import { Router, type IRouter, type NextFunction } from "express";
import { eq, sql } from "drizzle-orm";
import { db, usersTable, contactsTable } from "@workspace/db";
import { requireAuth, type AuthedRequest, FREE_CONTACT_LIMIT, LIFETIME_CONTACT_LIMIT } from "../lib/auth";

const router: IRouter = Router();
router.use((req, res, next) => requireAuth(req, res, next as NextFunction));

router.get("/me", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(contactsTable)
    .where(eq(contactsTable.userId, userId));
  res.json({
    id: user.id,
    clerkUserId: user.clerkUserId,
    email: user.email,
    lifetime: user.lifetime,
    contactCount: count ?? 0,
    contactLimit: user.lifetime ? LIFETIME_CONTACT_LIMIT : FREE_CONTACT_LIMIT,
    createdAt: user.createdAt.toISOString(),
  });
});

export default router;
