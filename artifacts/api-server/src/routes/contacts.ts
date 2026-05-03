import { Router, type IRouter, type Response, type NextFunction } from "express";
import { and, eq, desc, ilike, sql } from "drizzle-orm";
import { db, contactsTable, interactionsTable, usersTable } from "@workspace/db";
import {
  CreateContactBody,
  UpdateContactBody,
  GetContactParams,
  UpdateContactParams,
  DeleteContactParams,
  ListContactsQueryParams,
  GetContactResponse,
  UpdateContactResponse,
  ListContactsResponse,
  ListContactInteractionsParams,
  ListContactInteractionsResponse,
  LogInteractionParams,
  LogInteractionBody,
  DeleteInteractionParams,
} from "@workspace/api-zod";
import { requireAuth, type AuthedRequest, FREE_CONTACT_LIMIT, LIFETIME_CONTACT_LIMIT } from "../lib/auth";
import { avatarColorForName } from "../lib/avatar";

const router: IRouter = Router();

function nextTouchAt(
  lastInteractionAt: Date | null,
  createdAt: Date,
  cadenceDays: number,
): Date {
  const base = lastInteractionAt ?? createdAt;
  return new Date(base.getTime() + cadenceDays * 24 * 60 * 60 * 1000);
}

function shape(c: typeof contactsTable.$inferSelect) {
  return {
    ...c,
    avatarColor: avatarColorForName(c.name),
    lastInteractionAt: c.lastInteractionAt ? c.lastInteractionAt.toISOString() : null,
    nextTouchAt: nextTouchAt(c.lastInteractionAt, c.createdAt, c.cadenceDays).toISOString(),
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

router.use((req, res, next) => requireAuth(req, res, next as NextFunction));

router.get("/contacts", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const params = ListContactsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const filters = [eq(contactsTable.userId, userId)];
  if (params.data.search) {
    filters.push(ilike(contactsTable.name, `%${params.data.search}%`));
  }
  if (params.data.circle) {
    filters.push(eq(contactsTable.circle, params.data.circle));
  }
  if (params.data.tag) {
    filters.push(sql`${params.data.tag} = ANY(${contactsTable.tags})`);
  }
  const rows = await db
    .select()
    .from(contactsTable)
    .where(and(...filters))
    .orderBy(desc(contactsTable.lastInteractionAt), desc(contactsTable.createdAt));
  res.json(ListContactsResponse.parse(rows.map(shape)));
});

router.post("/contacts", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const parsed = CreateContactBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(contactsTable)
    .where(eq(contactsTable.userId, userId));
  const limit = user?.lifetime ? LIFETIME_CONTACT_LIMIT : FREE_CONTACT_LIMIT;
  if ((count ?? 0) >= limit) {
    res.status(402).json({
      error: `Free tier limited to ${FREE_CONTACT_LIMIT} contacts. Upgrade to lifetime for unlimited.`,
    });
    return;
  }
  const [row] = await db
    .insert(contactsTable)
    .values({
      userId,
      name: parsed.data.name,
      email: parsed.data.email ?? null,
      phone: parsed.data.phone ?? null,
      company: parsed.data.company ?? null,
      role: parsed.data.role ?? null,
      location: parsed.data.location ?? null,
      circle: parsed.data.circle,
      cadenceDays: parsed.data.cadenceDays,
      birthday: parsed.data.birthday ?? null,
      notes: parsed.data.notes ?? null,
      tags: parsed.data.tags ?? [],
    })
    .returning();
  res.status(201).json(UpdateContactResponse.parse(shape(row)));
});

router.get("/contacts/:id", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const params = GetContactParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [row] = await db
    .select()
    .from(contactsTable)
    .where(and(eq(contactsTable.id, params.data.id), eq(contactsTable.userId, userId)));
  if (!row) {
    res.status(404).json({ error: "Contact not found" });
    return;
  }
  const interactions = await db
    .select()
    .from(interactionsTable)
    .where(eq(interactionsTable.contactId, row.id))
    .orderBy(desc(interactionsTable.occurredAt));
  res.json(
    GetContactResponse.parse({
      ...shape(row),
      interactions: interactions.map((i) => ({
        ...i,
        occurredAt: i.occurredAt.toISOString(),
        createdAt: i.createdAt.toISOString(),
      })),
    }),
  );
});

router.patch("/contacts/:id", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const params = UpdateContactParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateContactBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const updates: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(parsed.data)) {
    if (v !== undefined) updates[k] = v;
  }
  const [row] = await db
    .update(contactsTable)
    .set(updates)
    .where(and(eq(contactsTable.id, params.data.id), eq(contactsTable.userId, userId)))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Contact not found" });
    return;
  }
  res.json(UpdateContactResponse.parse(shape(row)));
});

router.delete("/contacts/:id", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const params = DeleteContactParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [row] = await db
    .delete(contactsTable)
    .where(and(eq(contactsTable.id, params.data.id), eq(contactsTable.userId, userId)))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Contact not found" });
    return;
  }
  res.sendStatus(204);
});

router.get("/contacts/:id/interactions", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const params = ListContactInteractionsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [contact] = await db
    .select()
    .from(contactsTable)
    .where(and(eq(contactsTable.id, params.data.id), eq(contactsTable.userId, userId)));
  if (!contact) {
    res.status(404).json({ error: "Contact not found" });
    return;
  }
  const rows = await db
    .select()
    .from(interactionsTable)
    .where(eq(interactionsTable.contactId, contact.id))
    .orderBy(desc(interactionsTable.occurredAt));
  res.json(
    ListContactInteractionsResponse.parse(
      rows.map((i) => ({
        ...i,
        occurredAt: i.occurredAt.toISOString(),
        createdAt: i.createdAt.toISOString(),
      })),
    ),
  );
});

router.post("/contacts/:id/interactions", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const params = LogInteractionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = LogInteractionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [contact] = await db
    .select()
    .from(contactsTable)
    .where(and(eq(contactsTable.id, params.data.id), eq(contactsTable.userId, userId)));
  if (!contact) {
    res.status(404).json({ error: "Contact not found" });
    return;
  }
  const occurredAt = parsed.data.occurredAt ? new Date(parsed.data.occurredAt) : new Date();
  const [row] = await db
    .insert(interactionsTable)
    .values({
      userId,
      contactId: contact.id,
      kind: parsed.data.kind,
      summary: parsed.data.summary,
      occurredAt,
    })
    .returning();
  await db
    .update(contactsTable)
    .set({ lastInteractionAt: occurredAt })
    .where(eq(contactsTable.id, contact.id));
  res.status(201).json({
    ...row,
    occurredAt: row.occurredAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  });
});

router.delete("/interactions/:id", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const params = DeleteInteractionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [row] = await db
    .delete(interactionsTable)
    .where(and(eq(interactionsTable.id, params.data.id), eq(interactionsTable.userId, userId)))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Interaction not found" });
    return;
  }
  // Recompute last interaction
  const [latest] = await db
    .select()
    .from(interactionsTable)
    .where(eq(interactionsTable.contactId, row.contactId))
    .orderBy(desc(interactionsTable.occurredAt))
    .limit(1);
  await db
    .update(contactsTable)
    .set({ lastInteractionAt: latest ? latest.occurredAt : null })
    .where(eq(contactsTable.id, row.contactId));
  res.sendStatus(204);
});

export default router;
