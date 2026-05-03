import { Router, type IRouter, type NextFunction } from "express";
import { and, eq, desc, gte, sql } from "drizzle-orm";
import { db, contactsTable, interactionsTable } from "@workspace/db";
import { requireAuth, type AuthedRequest } from "../lib/auth";
import { avatarColorForName } from "../lib/avatar";

const router: IRouter = Router();
router.use((req, res, next) => requireAuth(req, res, next as NextFunction));

const DAY = 24 * 60 * 60 * 1000;

function nextTouchAt(
  lastInteractionAt: Date | null,
  createdAt: Date,
  cadenceDays: number,
): Date {
  // Stable base: if never contacted, count from when the contact was added,
  // so it eventually becomes overdue. Mirrors lib/digest.ts logic.
  const base = lastInteractionAt ?? createdAt;
  return new Date(base.getTime() + cadenceDays * DAY);
}

function shapeContact(c: typeof contactsTable.$inferSelect) {
  return {
    ...c,
    avatarColor: avatarColorForName(c.name),
    lastInteractionAt: c.lastInteractionAt ? c.lastInteractionAt.toISOString() : null,
    nextTouchAt: nextTouchAt(c.lastInteractionAt, c.createdAt, c.cadenceDays).toISOString(),
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

router.get("/dashboard/stats", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const now = Date.now();
  const contacts = await db.select().from(contactsTable).where(eq(contactsTable.userId, userId));
  const total = contacts.length;
  const byCircle = { inner: 0, close: 0, casual: 0, distant: 0 };
  let followUpsDue = 0;
  let goneCold = 0;
  let upcomingBdays = 0;
  for (const c of contacts) {
    const k = c.circle as keyof typeof byCircle;
    if (k in byCircle) byCircle[k]++;
    const nta = nextTouchAt(c.lastInteractionAt, c.createdAt, c.cadenceDays).getTime();
    if (nta <= now) followUpsDue++;
    if (nta + 30 * DAY <= now) goneCold++;
    if (c.birthday) {
      const [, m, d] = c.birthday.split("-").map((s) => parseInt(s, 10));
      if (m && d) {
        const today = new Date();
        const next = new Date(today.getFullYear(), m - 1, d);
        if (next.getTime() < today.getTime()) next.setFullYear(next.getFullYear() + 1);
        const diff = Math.ceil((next.getTime() - today.getTime()) / DAY);
        if (diff >= 0 && diff <= 30) upcomingBdays++;
      }
    }
  }
  const since30 = new Date(now - 30 * DAY);
  const sincePrev = new Date(now - 60 * DAY);
  const [{ c30 }] = await db
    .select({ c30: sql<number>`count(*)::int` })
    .from(interactionsTable)
    .where(and(eq(interactionsTable.userId, userId), gte(interactionsTable.occurredAt, since30)));
  const [{ cPrev }] = await db
    .select({ cPrev: sql<number>`count(*)::int` })
    .from(interactionsTable)
    .where(
      and(
        eq(interactionsTable.userId, userId),
        gte(interactionsTable.occurredAt, sincePrev),
      ),
    );
  const interactionsLast30 = c30 ?? 0;
  const interactionsPrev30 = Math.max(0, (cPrev ?? 0) - interactionsLast30);
  // Health score: 100 - 4*follow-ups-due - 6*gone-cold + small bonus for activity
  let health = 100 - followUpsDue * 4 - goneCold * 6 + Math.min(20, interactionsLast30);
  if (total === 0) health = 0;
  health = Math.max(0, Math.min(100, health));
  res.json({
    totalContacts: total,
    contactsByCircle: byCircle,
    followUpsDueCount: followUpsDue,
    goneColdCount: goneCold,
    upcomingBirthdaysCount: upcomingBdays,
    interactionsLast30Days: interactionsLast30,
    interactionsPrev30Days: interactionsPrev30,
    healthScore: health,
  });
});

router.get("/dashboard/follow-ups", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const now = Date.now();
  const rows = await db.select().from(contactsTable).where(eq(contactsTable.userId, userId));
  const items = rows
    .map((c) => ({
      contact: shapeContact(c),
      nta: nextTouchAt(c.lastInteractionAt, c.createdAt, c.cadenceDays).getTime(),
    }))
    .filter((x) => x.nta <= now)
    .sort((a, b) => a.nta - b.nta)
    .slice(0, 50)
    .map((x) => ({
      contact: x.contact,
      daysOverdue: Math.max(0, Math.floor((now - x.nta) / DAY)),
    }));
  res.json(items);
});

router.get("/dashboard/birthdays", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const today = new Date();
  const rows = await db
    .select()
    .from(contactsTable)
    .where(eq(contactsTable.userId, userId));
  const items: Array<{ contact: ReturnType<typeof shapeContact>; daysUntil: number; date: string }> = [];
  for (const c of rows) {
    if (!c.birthday) continue;
    const [, mm, dd] = c.birthday.split("-").map((s) => parseInt(s, 10));
    if (!mm || !dd) continue;
    const next = new Date(today.getFullYear(), mm - 1, dd);
    if (next.getTime() < today.setHours(0, 0, 0, 0)) next.setFullYear(next.getFullYear() + 1);
    const days = Math.ceil((next.getTime() - new Date().setHours(0, 0, 0, 0)) / DAY);
    if (days >= 0 && days <= 30) {
      items.push({
        contact: shapeContact(c),
        daysUntil: days,
        date: `${next.getFullYear()}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`,
      });
    }
  }
  items.sort((a, b) => a.daysUntil - b.daysUntil);
  res.json(items.slice(0, 30));
});

router.get("/dashboard/gone-cold", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const now = Date.now();
  const rows = await db.select().from(contactsTable).where(eq(contactsTable.userId, userId));
  const items = rows
    .map((c) => ({
      contact: shapeContact(c),
      nta: nextTouchAt(c.lastInteractionAt, c.createdAt, c.cadenceDays).getTime(),
    }))
    .filter((x) => x.nta + 30 * DAY <= now)
    .sort((a, b) => a.nta - b.nta)
    .slice(0, 50)
    .map((x) => ({
      contact: x.contact,
      daysOverdue: Math.floor((now - x.nta) / DAY),
    }));
  res.json(items);
});

router.get("/dashboard/recent-activity", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const rows = await db
    .select()
    .from(interactionsTable)
    .where(eq(interactionsTable.userId, userId))
    .orderBy(desc(interactionsTable.occurredAt))
    .limit(20);
  if (rows.length === 0) {
    res.json([]);
    return;
  }
  const ids = Array.from(new Set(rows.map((r) => r.contactId)));
  const contacts = await db
    .select()
    .from(contactsTable)
    .where(sql`${contactsTable.id} = ANY(${ids})`);
  const byId = new Map(contacts.map((c) => [c.id, shapeContact(c)]));
  res.json(
    rows
      .filter((r) => byId.has(r.contactId))
      .map((r) => ({
        interaction: {
          ...r,
          occurredAt: r.occurredAt.toISOString(),
          createdAt: r.createdAt.toISOString(),
        },
        contact: byId.get(r.contactId),
      })),
  );
});

export default router;
