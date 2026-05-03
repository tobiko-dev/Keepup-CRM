import { pgTable, serial, integer, text, timestamp, index } from "drizzle-orm/pg-core";
import { contactsTable } from "./contacts";
import { usersTable } from "./users";

export const interactionsTable = pgTable(
  "interactions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    contactId: integer("contact_id")
      .notNull()
      .references(() => contactsTable.id, { onDelete: "cascade" }),
    kind: text("kind").notNull().default("note"),
    summary: text("summary").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    contactIdx: index("interactions_contact_id_idx").on(t.contactId),
    userIdx: index("interactions_user_id_idx").on(t.userId),
  }),
);

export type Interaction = typeof interactionsTable.$inferSelect;
