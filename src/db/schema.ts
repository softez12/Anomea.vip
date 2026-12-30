import { pgTable, text, timestamp, boolean, uuid, integer, primaryKey } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  isAdmin: boolean("is_admin").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const inviteCodes = pgTable("invite_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  usedBy: uuid("used_by").references(() => users.id),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  createdBy: uuid("created_by").references(() => users.id),
});

/**
 * Update log (changelog) entries.
 * Only the admin account (ShowYT) can create / delete entries.
 * Every logged-in member can read them in the personal cabinet.
 */
export const updateLogs = pgTable("update_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  version: text("version"),
  tag: text("tag").notNull().default("Новое"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Subscription purchases. One row per purchase; the "current"
 * subscription of a user is the latest row with a future expiresAt.
 */
export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  plan: text("plan").notNull(),
  price: integer("price").notNull().default(0),
  status: text("status").notNull().default("active"),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Extra roles granted by the owner (ShowYT): "media", "beta".
 * "member" is implicit for everyone; "owner" belongs only to ShowYT.
 */
export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    role: text("role").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.role] })]
);

/**
 * Forum posts. kind: "kfg" (config + file-sharing link), "media", "news".
 * `link` is used only by "kfg" and must be a URL to an external file host.
 */
export const forumPosts = pgTable("forum_posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  link: text("link"),
  authorId: uuid("author_id").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Accounts banned by the owner. A row here blocks every session of that user. */
export const userBans = pgTable("user_bans", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id),
  reason: text("reason"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Support tickets. Visible and manageable only by the owner and beta testers. */
export const supportTickets = pgTable("support_tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  status: text("status").notNull().default("open"),
  authorId: uuid("author_id").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Replies from the owner or beta testers to a support ticket. */
export const supportReplies = pgTable("support_replies", {
  id: uuid("id").primaryKey().defaultRandom(),
  ticketId: uuid("ticket_id")
    .notNull()
    .references(() => supportTickets.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").references(() => users.id),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type InviteCode = typeof inviteCodes.$inferSelect;
export type UpdateLog = typeof updateLogs.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
export type ForumPost = typeof forumPosts.$inferSelect;
export type SupportTicket = typeof supportTickets.$inferSelect;
export type SupportReply = typeof supportReplies.$inferSelect;
