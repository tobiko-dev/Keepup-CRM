import { Router, type IRouter, type NextFunction } from "express";
import { parse } from "csv-parse/sync";
import { eq, sql } from "drizzle-orm";
import { db, contactsTable, usersTable } from "@workspace/db";
import { ImportContactsBody } from "@workspace/api-zod";
import {
  requireAuth,
  type AuthedRequest,
  FREE_CONTACT_LIMIT,
  LIFETIME_CONTACT_LIMIT,
} from "../lib/auth";

const router: IRouter = Router();

router.use((req, res, next) => requireAuth(req, res, next as NextFunction));

type Row = Record<string, string>;

function pick(row: Row, ...keys: string[]): string | null {
  for (const k of keys) {
    const v = row[k];
    if (v && v.trim()) return v.trim();
  }
  return null;
}

function rowToContact(row: Row): {
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  role: string | null;
  location: string | null;
  birthday: string | null;
  notes: string | null;
} | null {
  // Keepup native export
  let name = pick(row, "name", "Name");
  // LinkedIn export uses "First Name" + "Last Name"
  if (!name) {
    const first = pick(row, "First Name", "first_name");
    const last = pick(row, "Last Name", "last_name");
    if (first || last) name = [first, last].filter(Boolean).join(" ").trim();
  }
  if (!name) return null;

  const email =
    pick(row, "email", "Email", "Email Address") ??
    pick(row, "E-mail 1 - Value", "E-mail 2 - Value");

  const phone =
    pick(row, "phone", "Phone", "Phone Numbers") ??
    pick(row, "Phone 1 - Value", "Phone 2 - Value");

  const company = pick(row, "company", "Company", "Organization 1 - Name");
  const role = pick(row, "role", "Role", "Position", "Organization 1 - Title");
  const location =
    pick(row, "location", "Location") ??
    pick(row, "Address 1 - City", "Address 1 - Region");

  let birthday: string | null = null;
  const rawBday = pick(row, "birthday", "Birthday", "Birth Day", "Date Of Birth");
  if (rawBday) {
    // Accept YYYY-MM-DD; ignore otherwise to avoid bad inserts
    const m = rawBday.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) {
      const y = m[1];
      const mo = m[2].padStart(2, "0");
      const d = m[3].padStart(2, "0");
      birthday = `${y}-${mo}-${d}`;
    }
  }

  const notes =
    pick(row, "notes", "Notes", "Note") ??
    pick(row, "Notes 1 - Value");

  return { name, email, phone, company, role, location, birthday, notes };
}

router.post("/contacts/import", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const parsed = ImportContactsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  let rows: Row[];
  try {
    rows = parse(parsed.data.csv, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
      relax_column_count: true,
    }) as Row[];
  } catch (err) {
    res.status(400).json({
      imported: 0,
      skipped: 0,
      skippedReasons: [`Could not parse CSV: ${(err as Error).message}`],
      limitReached: false,
    });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  const limit = user?.lifetime ? LIFETIME_CONTACT_LIMIT : FREE_CONTACT_LIMIT;

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(contactsTable)
    .where(eq(contactsTable.userId, userId));

  let remaining = limit - (count ?? 0);
  let imported = 0;
  let skipped = 0;
  const reasons: string[] = [];

  for (const row of rows) {
    const c = rowToContact(row);
    if (!c) {
      skipped++;
      if (reasons.length < 5) reasons.push("Row missing a name was skipped.");
      continue;
    }
    if (remaining <= 0) {
      skipped++;
      continue;
    }
    await db.insert(contactsTable).values({
      userId,
      name: c.name,
      email: c.email,
      phone: c.phone,
      company: c.company,
      role: c.role,
      location: c.location,
      circle: "casual",
      cadenceDays: 90,
      birthday: c.birthday,
      notes: c.notes,
      tags: [],
    });
    imported++;
    remaining--;
  }

  const limitReached = remaining <= 0 && skipped > 0 && !user?.lifetime;
  if (limitReached) {
    reasons.push(
      `Free tier limited to ${FREE_CONTACT_LIMIT} contacts. Upgrade to import the rest.`,
    );
  }

  res.status(200).json({
    imported,
    skipped,
    skippedReasons: reasons,
    limitReached,
  });
});

router.get("/contacts/export", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const rows = await db
    .select()
    .from(contactsTable)
    .where(eq(contactsTable.userId, userId));

  const cols = [
    "name",
    "email",
    "phone",
    "company",
    "role",
    "location",
    "circle",
    "cadenceDays",
    "birthday",
    "tags",
    "notes",
    "lastInteractionAt",
  ] as const;

  const escape = (v: unknown): string => {
    if (v === null || v === undefined) return "";
    let s: string;
    if (v instanceof Date) s = v.toISOString();
    else if (Array.isArray(v)) s = v.join("|");
    else s = String(v);
    if (/[",\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [cols.join(",")];
  for (const r of rows) {
    lines.push(
      cols
        .map((k) => escape((r as unknown as Record<string, unknown>)[k]))
        .join(","),
    );
  }
  const csv = lines.join("\n") + "\n";

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="keepup-contacts-${new Date().toISOString().slice(0, 10)}.csv"`,
  );
  res.status(200).send(csv);
});

export default router;
