import { pgTable, serial, integer, text, timestamp, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const contactsTable = pgTable(
  "contacts",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    email: text("email"),
    phone: text("phone"),
    company: text("company"),
    role: text("role"),
    location: text("location"),
    circle: text("circle").notNull().default("casual"),
    cadenceDays: integer("cadence_days").notNull().default(30),
    birthday: text("birthday"),
    notes: text("notes"),
    tags: text("tags").array().notNull().default([]),
    lastInteractionAt: timestamp("last_interaction_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => ({
    userIdx: index("contacts_user_id_idx").on(t.userId),
  }),
);

export type Contact = typeof contactsTable.$inferSelect;
