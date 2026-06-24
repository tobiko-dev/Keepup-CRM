import cron from "node-cron";
import { eq, and, isNotNull, sql } from "drizzle-orm";
import { db, contactsTable, usersTable } from "@workspace/db";
import { logger } from "./logger";

interface DigestEntry {
  userId: number;
  email: string | null;
  followUpsDue: number;
  goneCold: number;
  birthdaysToday: number;
  birthdaysThisWeek: number;
}

export async function computeDailyDigests(now: Date = new Date()): Promise<DigestEntry[]> {
  const users = await db.select().from(usersTable);
  const out: DigestEntry[] = [];

  for (const user of users) {
    const contacts = await db
      .select()
      .from(contactsTable)
      .where(eq(contactsTable.userId, user.id));

    let followUpsDue = 0;
    let goneCold = 0;
    let birthdaysToday = 0;
    let birthdaysThisWeek = 0;

    const todayMD = `${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    for (const c of contacts) {
      const last = c.lastInteractionAt;
      if (last) {
        const days = Math.floor((now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
        if (days >= c.cadenceDays) followUpsDue++;
        if (days >= c.cadenceDays * 2) goneCold++;
      } else {
        // Never contacted counts as overdue once cadence has elapsed since creation
        const daysSinceAdded = Math.floor(
          (now.getTime() - c.createdAt.getTime()) / (1000 * 60 * 60 * 24),
        );
        if (daysSinceAdded >= c.cadenceDays) followUpsDue++;
      }
      if (c.birthday) {
        const md = c.birthday.slice(5);
        if (md === todayMD) {
          birthdaysToday++;
          birthdaysThisWeek++;
        } else {
          // Check whether this birthday (any year) lands within the next 7 days
          const [, mo, d] = c.birthday.split("-").map((s) => Number(s));
          const candidateThisYear = new Date(now.getFullYear(), mo - 1, d);
          const candidateNextYear = new Date(now.getFullYear() + 1, mo - 1, d);
          const candidate =
            candidateThisYear >= new Date(now.getFullYear(), now.getMonth(), now.getDate())
              ? candidateThisYear
              : candidateNextYear;
          if (candidate <= inSevenDays) birthdaysThisWeek++;
        }
      }
    }

    if (followUpsDue + goneCold + birthdaysToday + birthdaysThisWeek > 0) {
      out.push({
        userId: user.id,
        email: user.email,
        followUpsDue,
        goneCold,
        birthdaysToday,
        birthdaysThisWeek,
      });
    }
  }

  return out;
}

function renderDigest(entry: DigestEntry): string {
  const lines: string[] = ["Your Keepup digest"];
  if (entry.followUpsDue > 0) {
    lines.push(`- ${entry.followUpsDue} contact${entry.followUpsDue === 1 ? "" : "s"} due for a check-in today.`);
  }
  if (entry.goneCold > 0) {
    lines.push(`- ${entry.goneCold} contact${entry.goneCold === 1 ? " has" : "s have"} gone cold.`);
  }
  if (entry.birthdaysToday > 0) {
    lines.push(`- ${entry.birthdaysToday} birthday${entry.birthdaysToday === 1 ? "" : "s"} today.`);
  } else if (entry.birthdaysThisWeek > 0) {
    lines.push(`- ${entry.birthdaysThisWeek} birthday${entry.birthdaysThisWeek === 1 ? "" : "s"} in the next 7 days.`);
  }
  return lines.join("\n");
}

async function sendDigest(entry: DigestEntry): Promise<void> {
  const body = renderDigest(entry);
  // If a Resend key is configured, send via Resend; otherwise log so the
  // digest pipeline is observable in logs and easy to wire up later.
  const resendKey = process.env.RESEND_API_KEY;
  const fromAddress = process.env.DIGEST_FROM_EMAIL || "Keepup <digest@keepup.app>";
  if (resendKey && entry.email) {
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [entry.email],
          subject: "Your Keepup follow-up digest",
          text: body,
        }),
      });
      if (!r.ok) {
        const text = await r.text();
        logger.warn({ status: r.status, text, email: entry.email }, "digest.resend.failed");
      } else {
        logger.info({ email: entry.email }, "digest.resend.sent");
      }
    } catch (err) {
      logger.warn({ err, email: entry.email }, "digest.resend.error");
    }
  } else {
    logger.info({ entry, body }, "digest.preview (no email provider configured)");
  }
}

export async function runDailyDigest(now: Date = new Date()): Promise<number> {
  const entries = await computeDailyDigests(now);
  for (const e of entries) {
    await sendDigest(e);
  }
  logger.info({ count: entries.length }, "digest.run.complete");
  return entries.length;
}

let started = false;
export function startDigestCron(): void {
  if (started) return;
  started = true;
  // 8:00 AM server time, every day
  cron.schedule("0 8 * * *", () => {
    void runDailyDigest().catch((err) =>
      logger.error({ err }, "digest.run.failed"),
    );
  });
  logger.info("digest cron scheduled (daily 08:00)");
}
