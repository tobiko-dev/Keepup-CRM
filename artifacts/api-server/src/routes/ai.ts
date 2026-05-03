import { Router, type IRouter, type NextFunction } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db, contactsTable, interactionsTable } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  SummarizeNotesParams,
  DraftFollowupMessageParams,
  DraftFollowupMessageBody,
} from "@workspace/api-zod";
import { requireAuth, type AuthedRequest } from "../lib/auth";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.use((req, res, next) => requireAuth(req, res, next as NextFunction));

async function loadContactWithHistory(userId: number, contactId: number) {
  const [contact] = await db
    .select()
    .from(contactsTable)
    .where(and(eq(contactsTable.id, contactId), eq(contactsTable.userId, userId)));
  if (!contact) return null;
  const interactions = await db
    .select()
    .from(interactionsTable)
    .where(eq(interactionsTable.contactId, contact.id))
    .orderBy(desc(interactionsTable.occurredAt))
    .limit(10);
  return { contact, interactions };
}

async function aiText(prompt: string, system: string): Promise<string> {
  const response = await openai.chat.completions.create({
    model: "gpt-5.4",
    max_completion_tokens: 8192,
    messages: [
      { role: "system", content: system },
      { role: "user", content: prompt },
    ],
  });
  return response.choices[0]?.message?.content?.trim() ?? "";
}

router.post("/contacts/:id/ai/summarize-notes", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const params = SummarizeNotesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const data = await loadContactWithHistory(userId, params.data.id);
  if (!data) {
    res.status(404).json({ error: "Contact not found" });
    return;
  }

  const { contact, interactions } = data;
  const history = interactions
    .map((i) => `- ${i.occurredAt.toISOString().slice(0, 10)} [${i.kind}] ${i.summary}`)
    .join("\n");

  const userPrompt = `Person: ${contact.name}${contact.role ? `, ${contact.role}` : ""}${contact.company ? ` at ${contact.company}` : ""}.
Freeform notes:
${contact.notes || "(none)"}

Recent interactions:
${history || "(none)"}

Write a 3-5 bullet summary of who this person is, what matters to them, and what the user should remember next time they talk. Plain text bullets only.`;

  try {
    const text = await aiText(
      userPrompt,
      "You are a concise assistant that helps a person remember what matters about people in their network. Be specific, never invent facts not in the notes.",
    );
    res.json({ text });
  } catch (err) {
    logger.error({ err }, "ai.summarizeNotes failed");
    res.status(503).json({ error: "AI service unavailable. Please try again later." });
  }
});

router.post("/contacts/:id/ai/draft-followup", async (req, res): Promise<void> => {
  const userId = (req as unknown as AuthedRequest).userId;
  const params = DraftFollowupMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = DraftFollowupMessageBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const data = await loadContactWithHistory(userId, params.data.id);
  if (!data) {
    res.status(404).json({ error: "Contact not found" });
    return;
  }

  const { contact, interactions } = data;
  const history = interactions
    .slice(0, 5)
    .map((i) => `- ${i.occurredAt.toISOString().slice(0, 10)} [${i.kind}] ${i.summary}`)
    .join("\n");

  const userPrompt = `Draft a short ${body.data.tone} follow-up message I can send to ${contact.name}.

Context:
- Notes about them: ${contact.notes || "(none)"}
- Recent interactions:
${history || "(none)"}
${body.data.intent ? `\nMy goal for this message: ${body.data.intent}` : ""}

Rules:
- 2-4 sentences, no greeting like "Hey [Name]" — just the body.
- Reference one specific thing from our history if possible.
- Sound like a real person, not a template.`;

  try {
    const text = await aiText(
      userPrompt,
      "You are a thoughtful writing assistant that drafts brief, sincere personal messages.",
    );
    res.json({ text });
  } catch (err) {
    logger.error({ err }, "ai.draftFollowup failed");
    res.status(503).json({ error: "AI service unavailable. Please try again later." });
  }
});

export default router;
