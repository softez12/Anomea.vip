import { pgTable, text, timestamp, boolean, uuid, integer, primaryKey, customType } from "drizzle-orm/pg-core";

/** Binary column (PostgreSQL BYTEA, also supported by the embedded PGLite backend). */
const bytea = customType<{ data: Buffer; driverData: Buffer | Uint8Array }>({
  dataType() {
    return "bytea";
  },
  fromDriver(value: Buffer | Uint8Array) {
    return Buffer.isBuffer(value) ? value : Buffer.from(value);
  },
});

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Public numeric id: 0 for the owner, 1, 2, 3… for members in registration order. */
  uid: integer("uid"),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email").notNull().default(""),
  usernameChanges: integer("username_changes").notNull().default(0),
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


/**
 * Extended profile + site preferences (one row per user, created lazily).
 * avatarUrl/bannerUrl hold compressed data URLs (small community, no blob
 * storage needed). onlineSeconds feeds the "Времятель" achievement.
 */
export const profiles = pgTable("profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  bio: text("bio").notNull().default(""),
  bioColor: text("bio_color").notNull().default("#d1c9e0"),
  nickColor: text("nick_color").notNull().default(""),
  socialLink: text("social_link").notNull().default(""),
  tgLink: text("tg_link").notNull().default(""),
  youtubeLink: text("youtube_link").notNull().default(""),
  discordLink: text("discord_link").notNull().default(""),
  vkLink: text("vk_link").notNull().default(""),
  avatarFrame: text("avatar_frame").notNull().default("none"),
  statusText: text("status_text").notNull().default(""),
  bannerDim: integer("banner_dim").notNull().default(30),
  nickGlow: boolean("nick_glow").notNull().default(false),
  weatherIntensity: integer("weather_intensity").notNull().default(100),
  petSize: integer("pet_size").notNull().default(56),
  animationsOff: boolean("animations_off").notNull().default(false),
  siteBg: text("site_bg").notNull().default("glow"),
  petSkin: text("pet_skin").notNull().default("classic"),
  nickStyle: text("nick_style").notNull().default("default"),
  cursorGlow: boolean("cursor_glow").notNull().default(false),
  fontStyle: text("font_style").notNull().default("unbounded"),
  accent1: text("accent1").notNull().default(""),
  accent2: text("accent2").notNull().default(""),
  bgUrl: text("bg_url"),
  cardStyle: text("card_style").notNull().default("default"),
  uiRadius: text("ui_radius").notNull().default("default"),
  cursorRing: boolean("cursor_ring").notNull().default(false),
  avatarShape: text("avatar_shape").notNull().default("round"),
  bannerFx: text("banner_fx").notNull().default("none"),
  profileTint: text("profile_tint").notNull().default(""),
  showOnline: boolean("show_online").notNull().default(true),
  hideBadges: boolean("hide_badges").notNull().default(false),
  lastSeen: timestamp("last_seen"),
  petActive: boolean("pet_active").notNull().default(true),
  glowIntensity: integer("glow_intensity").notNull().default(100),
  wallOpen: boolean("wall_open").notNull().default(true),
  showStats: boolean("show_stats").notNull().default(true),
  bgPreset: text("bg_preset").notNull().default("none"),
  bgDim: integer("bg_dim").notNull().default(68),
  bgBlur: integer("bg_blur").notNull().default(0),
  bannerPos: text("banner_pos").notNull().default("center"),
  bioAlign: text("bio_align").notNull().default("left"),
  avatarSize: integer("avatar_size").notNull().default(128),
  petSpecies: text("pet_species").notNull().default("frog"),
  cursorSparkles: boolean("cursor_sparkles").notNull().default(false),
  bannerBlur: integer("banner_blur").notNull().default(0),
  avatarUrl: text("avatar_url"),
  bannerUrl: text("banner_url"),
  style: text("style").notNull().default("default"),
  theme: text("theme").notNull().default("violet"),
  weather: text("weather").notNull().default("none"),
  petEnabled: boolean("pet_enabled").notNull().default(false),
  onlineSeconds: integer("online_seconds").notNull().default(0),
  downloadsCount: integer("downloads_count").notNull().default(0),
  streakDays: integer("streak_days").notNull().default(0),
  lastVisitDate: text("last_visit_date").notNull().default(""),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Public chat messages (forum chat tab). Polled by clients — see /api/chat. */
export const chatMessages = pgTable("chat_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  authorId: uuid("author_id").references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Wall messages written on someone's public profile. */
export const profileMessages = pgTable("profile_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  wallUserId: uuid("wall_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * Badge definitions. Quest badges are seeded from lib/achievements;
 * the owner can also create custom emoji badges in the admin panel.
 */
export const badges = pgTable("badges", {
  id: text("id").primaryKey(),
  emoji: text("emoji").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  color: text("color").notNull().default("#a086ff"),
  custom: boolean("custom").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Earned badges per user (quest-auto or granted by the owner). */
export const userBadges = pgTable(
  "user_badges",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    badgeId: text("badge_id")
      .notNull()
      .references(() => badges.id, { onDelete: "cascade" }),
    grantedAt: timestamp("granted_at").notNull().defaultNow(),
    grantedBy: uuid("granted_by").references(() => users.id),
  },
  (t) => [primaryKey({ columns: [t.userId, t.badgeId] })]
);

export type User = typeof users.$inferSelect;
export type InviteCode = typeof inviteCodes.$inferSelect;
export type UpdateLog = typeof updateLogs.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
export type ForumPost = typeof forumPosts.$inferSelect;
export type SupportTicket = typeof supportTickets.$inferSelect;
export type SupportReply = typeof supportReplies.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type ProfileMessage = typeof profileMessages.$inferSelect;
export type Badge = typeof badges.$inferSelect;
export type UserBadge = typeof userBadges.$inferSelect;

/**
 * Loader DLL releases. The binary lives in the database (BYTEA, encrypted when
 * DLL_STORAGE_KEY is set). Only the owner (ShowYT) uploads them; exactly one
 * release is active — the loader downloads the active one.
 */
export const dllReleases = pgTable("dll_releases", {
  id: uuid("id").primaryKey().defaultRandom(),
  filename: text("filename").notNull(),
  version: text("version"),
  size: integer("size").notNull(),
  sha256: text("sha256").notNull(),
  data: bytea("data").notNull(),
  isActive: boolean("is_active").notNull().default(false),
  uploadedBy: uuid("uploaded_by").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Chunked upload session for a DLL (owner only). */
export const dllUploads = pgTable("dll_uploads", {
  id: uuid("id").primaryKey().defaultRandom(),
  filename: text("filename").notNull(),
  version: text("version"),
  size: integer("size").notNull(),
  totalChunks: integer("total_chunks").notNull(),
  uploadedBy: uuid("uploaded_by").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const dllUploadChunks = pgTable(
  "dll_upload_chunks",
  {
    uploadId: uuid("upload_id")
      .notNull()
      .references(() => dllUploads.id),
    idx: integer("idx").notNull(),
    data: bytea("data").notNull(),
  },
  (t) => [primaryKey({ columns: [t.uploadId, t.idx] })]
);

/**
 * Loader executable (Loader.exe) releases. Same storage model as the DLL
 * releases: the binary lives in the database (BYTEA, encrypted when
 * DLL_STORAGE_KEY is set) and exactly one release is active.
 */
export const loaderReleases = pgTable("loader_releases", {
  id: uuid("id").primaryKey().defaultRandom(),
  filename: text("filename").notNull(),
  version: text("version"),
  size: integer("size").notNull(),
  sha256: text("sha256").notNull(),
  data: bytea("data").notNull(),
  isActive: boolean("is_active").notNull().default(false),
  uploadedBy: uuid("uploaded_by").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Chunked upload session for the loader executable (owner only). */
export const loaderUploads = pgTable("loader_uploads", {
  id: uuid("id").primaryKey().defaultRandom(),
  filename: text("filename").notNull(),
  version: text("version"),
  size: integer("size").notNull(),
  totalChunks: integer("total_chunks").notNull(),
  uploadedBy: uuid("uploaded_by").references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const loaderUploadChunks = pgTable(
  "loader_upload_chunks",
  {
    uploadId: uuid("upload_id")
      .notNull()
      .references(() => loaderUploads.id),
    idx: integer("idx").notNull(),
    data: bytea("data").notNull(),
  },
  (t) => [primaryKey({ columns: [t.uploadId, t.idx] })]
);

/**
 * One computer per account: the loader sends its hardware id (X-HWID); the
 * first one is bound, any other is rejected until the binding is reset from
 * the site (by the user or the owner).
 */
export const hwidBindings = pgTable("hwid_bindings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id),
  hwid: text("hwid").notNull(),
  boundAt: timestamp("bound_at").notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at").notNull().defaultNow(),
});

export type DllRelease = typeof dllReleases.$inferSelect;
export type LoaderRelease = typeof loaderReleases.$inferSelect;
export type HwidBinding = typeof hwidBindings.$inferSelect;
