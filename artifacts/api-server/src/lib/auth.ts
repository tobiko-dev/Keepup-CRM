import { getAuth, clerkClient } from "@clerk/express";
import type { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";

export interface AuthedRequest extends Request {
  userId: number;
  clerkUserId: string;
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const auth = getAuth(req);
  const clerkUserId =
    (auth?.sessionClaims as { userId?: string } | undefined)?.userId ||
    auth?.userId;
  if (!clerkUserId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  let [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.clerkUserId, clerkUserId));

  if (!user) {
    let email: string | null = null;
    try {
      const clerkUser = await clerkClient.users.getUser(clerkUserId);
      email = clerkUser.primaryEmailAddress?.emailAddress ?? null;
    } catch {
      email = null;
    }
    await db
      .insert(usersTable)
      .values({ clerkUserId, email })
      .onConflictDoNothing({ target: usersTable.clerkUserId });
    [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.clerkUserId, clerkUserId));
    if (!user) {
      res.status(500).json({ error: "User provisioning failed" });
      return;
    }
  }

  (req as AuthedRequest).userId = user.id;
  (req as AuthedRequest).clerkUserId = clerkUserId;
  next();
}

export const FREE_CONTACT_LIMIT = 25;
export const LIFETIME_CONTACT_LIMIT = 100000;
