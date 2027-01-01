import { asc, eq, ilike } from "drizzle-orm";
import type { AppDb } from "@/db";
import { profileMessages, profiles, users, type Profile } from "@/db/schema";
import { THEME_IDS, PROFILE_STYLE_IDS, WEATHERS, SITE_BG_IDS, PET_SKIN_IDS, NICK_STYLE_IDS, FONT_STYLE_IDS, CARD_STYLE_IDS, UI_RADIUS_IDS, AVATAR_SHAPE_IDS, BANNER_FX_IDS, BG_PRESET_IDS, BANNER_POSITION_IDS, BIO_ALIGN_IDS, PET_SPECIES_IDS } from "@/lib/appearance";
import { getUserRoles, displayRoles } from "@/lib/roles";
import { getUserBadges, getBadgesForUsers, type OwnedBadge } from "@/lib/achievements";
import { isOwner, type JWTPayload as _JWT } from "@/lib/auth";

/** Serialized profile as sent to clients (nulls become empty strings). */
export interface ProfileData {
  bio: string;
  bioColor: string;
  nickColor: string;
  socialLink: string;
  tgLink: string;
  youtubeLink: string;
  discordLink: string;
  vkLink: string;
  avatarFrame: string;
  statusText: string;
  bannerDim: number;
  nickGlow: boolean;
  weatherIntensity: number;
  petSize: number;
  animationsOff: boolean;
  siteBg: string;
  petSkin: string;
  nickStyle: string;
  cursorGlow: boolean;
  fontStyle: string;
  accent1: string;
  accent2: string;
  bgUrl: string | null;
  cardStyle: string;
  uiRadius: string;
  cursorRing: boolean;
  avatarShape: string;
  bannerFx: string;
  profileTint: string;
  showOnline: boolean;
  hideBadges: boolean;
  petActive: boolean;
  glowIntensity: number;
  wallOpen: boolean;
  showStats: boolean;
  bgPreset: string;
  bgDim: number;
  bgBlur: number;
  bannerPos: string;
  bioAlign: string;
  avatarSize: number;
  petSpecies: string;
  cursorSparkles: boolean;
  bannerBlur: number;
  lastSeen: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  style: string;
  theme: string;
  weather: string;
  petEnabled: boolean;
  onlineSeconds: number;
}

export const DEFAULT_PROFILE: ProfileData = {
  bio: "",
  bioColor: "#d1c9e0",
  nickColor: "",
  socialLink: "",
  tgLink: "",
  youtubeLink: "",
  discordLink: "",
  vkLink: "",
  avatarFrame: "none",
  statusText: "",
  bannerDim: 30,
  nickGlow: false,
  weatherIntensity: 100,
  petSize: 56,
  animationsOff: false,
  siteBg: "glow",
  petSkin: "classic",
  nickStyle: "default",
  cursorGlow: false,
  fontStyle: "unbounded",
  accent1: "",
  accent2: "",
  bgUrl: null,
  cardStyle: "default",
  uiRadius: "default",
  cursorRing: false,
  avatarShape: "round",
  bannerFx: "none",
  profileTint: "",
  showOnline: true,
  hideBadges: false,
  petActive: true,
  glowIntensity: 100,
  wallOpen: true,
  showStats: true,
  bgPreset: "none",
  bgDim: 68,
  bgBlur: 0,
  bannerPos: "center",
  bioAlign: "left",
  avatarSize: 128,
  petSpecies: "frog",
  cursorSparkles: false,
  bannerBlur: 0,
  lastSeen: null,
  avatarUrl: null,
  bannerUrl: null,
  style: "default",
  theme: "violet",
  weather: "none",
  petEnabled: false,
  onlineSeconds: 0,
};

export function serializeProfile(row: Profile | undefined | null): ProfileData {
  if (!row) return { ...DEFAULT_PROFILE };
  return {
    bio: row.bio ?? "",
    bioColor: row.bioColor || DEFAULT_PROFILE.bioColor,
    nickColor: row.nickColor ?? "",
    socialLink: row.socialLink ?? "",
    tgLink: row.tgLink ?? "",
    youtubeLink: row.youtubeLink ?? "",
    discordLink: row.discordLink ?? "",
    vkLink: row.vkLink ?? "",
    avatarFrame: (AVATAR_FRAMES as readonly string[]).includes(row.avatarFrame) ? row.avatarFrame : "none",
    statusText: row.statusText ?? "",
    bannerDim: typeof row.bannerDim === "number" ? Math.min(70, Math.max(0, row.bannerDim)) : 30,
    nickGlow: Boolean(row.nickGlow),
    weatherIntensity: typeof row.weatherIntensity === "number" ? Math.min(150, Math.max(30, row.weatherIntensity)) : 100,
    petSize: typeof row.petSize === "number" ? Math.min(96, Math.max(36, row.petSize)) : 56,
    animationsOff: Boolean(row.animationsOff),
    siteBg: SITE_BG_IDS.includes(row.siteBg as (typeof SITE_BG_IDS)[number]) ? row.siteBg : "glow",
    petSkin: PET_SKIN_IDS.includes(row.petSkin as (typeof PET_SKIN_IDS)[number]) ? row.petSkin : "classic",
    nickStyle: NICK_STYLE_IDS.includes(row.nickStyle as (typeof NICK_STYLE_IDS)[number]) ? row.nickStyle : "default",
    cursorGlow: Boolean(row.cursorGlow),
    fontStyle: FONT_STYLE_IDS.includes(row.fontStyle as (typeof FONT_STYLE_IDS)[number]) ? row.fontStyle : "unbounded",
    accent1: typeof row.accent1 === "string" && HEX_RE.test(row.accent1) ? row.accent1 : "",
    accent2: typeof row.accent2 === "string" && HEX_RE.test(row.accent2) ? row.accent2 : "",
    bgUrl: row.bgUrl ?? null,
    cardStyle: CARD_STYLE_IDS.includes(row.cardStyle as (typeof CARD_STYLE_IDS)[number]) ? row.cardStyle : "default",
    uiRadius: UI_RADIUS_IDS.includes(row.uiRadius as (typeof UI_RADIUS_IDS)[number]) ? row.uiRadius : "default",
    cursorRing: Boolean(row.cursorRing),
    avatarShape: AVATAR_SHAPE_IDS.includes(row.avatarShape as (typeof AVATAR_SHAPE_IDS)[number]) ? row.avatarShape : "round",
    bannerFx: BANNER_FX_IDS.includes(row.bannerFx as (typeof BANNER_FX_IDS)[number]) ? row.bannerFx : "none",
    profileTint: typeof row.profileTint === "string" && HEX_RE.test(row.profileTint) ? row.profileTint : "",
    showOnline: row.showOnline !== false,
    hideBadges: Boolean(row.hideBadges),
    petActive: row.petActive !== false,
    glowIntensity: typeof row.glowIntensity === "number" ? Math.min(100, Math.max(20, row.glowIntensity)) : 100,
    wallOpen: row.wallOpen !== false,
    showStats: row.showStats !== false,
    bgPreset: BG_PRESET_IDS.includes(row.bgPreset as (typeof BG_PRESET_IDS)[number]) ? row.bgPreset : "none",
    bgDim: typeof row.bgDim === "number" ? Math.min(97, Math.max(40, row.bgDim)) : 68,
    bgBlur: typeof row.bgBlur === "number" ? Math.min(12, Math.max(0, row.bgBlur)) : 0,
    bannerPos: BANNER_POSITION_IDS.includes(row.bannerPos as (typeof BANNER_POSITION_IDS)[number]) ? row.bannerPos : "center",
    bioAlign: BIO_ALIGN_IDS.includes(row.bioAlign as (typeof BIO_ALIGN_IDS)[number]) ? row.bioAlign : "left",
    avatarSize: typeof row.avatarSize === "number" ? Math.min(176, Math.max(72, row.avatarSize)) : 128,
    petSpecies: PET_SPECIES_IDS.includes(row.petSpecies as (typeof PET_SPECIES_IDS)[number]) ? row.petSpecies : "frog",
    cursorSparkles: Boolean(row.cursorSparkles),
    bannerBlur: typeof row.bannerBlur === "number" ? Math.min(8, Math.max(0, row.bannerBlur)) : 0,
    lastSeen: row.lastSeen ? new Date(row.lastSeen as unknown as string).toISOString() : null,
    avatarUrl: row.avatarUrl ?? null,
    bannerUrl: row.bannerUrl ?? null,
    style: PROFILE_STYLE_IDS.includes(row.style) ? row.style : "default",
    theme: THEME_IDS.includes(row.theme) ? row.theme : "violet",
    weather: (WEATHERS as readonly string[]).includes(row.weather) ? row.weather : "none",
    petEnabled: Boolean(row.petEnabled),
    onlineSeconds: row.onlineSeconds ?? 0,
  };
}

export async function getProfile(db: AppDb, userId: string): Promise<ProfileData> {
  const [row] = await db.select().from(profiles).where(eq(profiles.userId, userId));
  return serializeProfile(row);
}

export async function upsertProfile(db: AppDb, userId: string, patch: Partial<ProfileData>): Promise<ProfileData> {
  const values: Partial<typeof profiles.$inferInsert> = { userId, updatedAt: new Date() };
  if (patch.bio !== undefined) values.bio = patch.bio;
  if (patch.bioColor !== undefined) values.bioColor = patch.bioColor;
  if (patch.nickColor !== undefined) values.nickColor = patch.nickColor;
  if (patch.socialLink !== undefined) values.socialLink = patch.socialLink;
  if (patch.tgLink !== undefined) values.tgLink = patch.tgLink;
  if (patch.youtubeLink !== undefined) values.youtubeLink = patch.youtubeLink;
  if (patch.discordLink !== undefined) values.discordLink = patch.discordLink;
  if (patch.vkLink !== undefined) values.vkLink = patch.vkLink;
  if (patch.avatarFrame !== undefined) values.avatarFrame = patch.avatarFrame;
  if (patch.statusText !== undefined) values.statusText = patch.statusText;
  if (patch.bannerDim !== undefined) values.bannerDim = patch.bannerDim;
  if (patch.nickGlow !== undefined) values.nickGlow = patch.nickGlow;
  if (patch.weatherIntensity !== undefined) values.weatherIntensity = patch.weatherIntensity;
  if (patch.petSize !== undefined) values.petSize = patch.petSize;
  if (patch.animationsOff !== undefined) values.animationsOff = patch.animationsOff;
  if (patch.siteBg !== undefined) values.siteBg = patch.siteBg;
  if (patch.petSkin !== undefined) values.petSkin = patch.petSkin;
  if (patch.nickStyle !== undefined) values.nickStyle = patch.nickStyle;
  if (patch.cursorGlow !== undefined) values.cursorGlow = patch.cursorGlow;
  if (patch.fontStyle !== undefined) values.fontStyle = patch.fontStyle;
  if (patch.accent1 !== undefined) values.accent1 = patch.accent1;
  if (patch.accent2 !== undefined) values.accent2 = patch.accent2;
  if (patch.bgUrl !== undefined) values.bgUrl = patch.bgUrl;
  if (patch.cardStyle !== undefined) values.cardStyle = patch.cardStyle;
  if (patch.uiRadius !== undefined) values.uiRadius = patch.uiRadius;
  if (patch.cursorRing !== undefined) values.cursorRing = patch.cursorRing;
  if (patch.avatarShape !== undefined) values.avatarShape = patch.avatarShape;
  if (patch.bannerFx !== undefined) values.bannerFx = patch.bannerFx;
  if (patch.profileTint !== undefined) values.profileTint = patch.profileTint;
  if (patch.showOnline !== undefined) values.showOnline = patch.showOnline;
  if (patch.hideBadges !== undefined) values.hideBadges = patch.hideBadges;
  if (patch.petActive !== undefined) values.petActive = patch.petActive;
  if (patch.glowIntensity !== undefined) values.glowIntensity = patch.glowIntensity;
  if (patch.wallOpen !== undefined) values.wallOpen = patch.wallOpen;
  if (patch.showStats !== undefined) values.showStats = patch.showStats;
  if (patch.bgPreset !== undefined) values.bgPreset = patch.bgPreset;
  if (patch.bgDim !== undefined) values.bgDim = patch.bgDim;
  if (patch.bgBlur !== undefined) values.bgBlur = patch.bgBlur;
  if (patch.bannerPos !== undefined) values.bannerPos = patch.bannerPos;
  if (patch.bioAlign !== undefined) values.bioAlign = patch.bioAlign;
  if (patch.avatarSize !== undefined) values.avatarSize = patch.avatarSize;
  if (patch.petSpecies !== undefined) values.petSpecies = patch.petSpecies;
  if (patch.cursorSparkles !== undefined) values.cursorSparkles = patch.cursorSparkles;
  if (patch.bannerBlur !== undefined) values.bannerBlur = patch.bannerBlur;
  if (patch.avatarUrl !== undefined) values.avatarUrl = patch.avatarUrl;
  if (patch.bannerUrl !== undefined) values.bannerUrl = patch.bannerUrl;
  if (patch.style !== undefined) values.style = patch.style;
  if (patch.theme !== undefined) values.theme = patch.theme;
  if (patch.weather !== undefined) values.weather = patch.weather;
  if (patch.petEnabled !== undefined) values.petEnabled = patch.petEnabled;
  if (patch.onlineSeconds !== undefined) values.onlineSeconds = patch.onlineSeconds;

  await db
    .insert(profiles)
    .values(values)
    .onConflictDoUpdate({ target: profiles.userId, set: values });
  return getProfile(db, userId);
}

/* ───────── validation helpers (shared by profile routes) ───────── */

export const AVATAR_FRAMES = ["none", "gradient", "gold", "neon", "rainbow", "ice", "fire", "crystal", "ocean", "galaxy", "mint", "rose"] as const;

export const HEX_RE = /^#[0-9a-fA-F]{6}$/;
export const MAX_IMAGE_CHARS = 400_000; // compressed jpeg data URL budget

export function isHexColor(v: unknown): v is string {
  return typeof v === "string" && HEX_RE.test(v);
}

/** Avatar/banner uploads arrive as compressed jpeg data URLs from the client. */
export function isImageDataUrl(v: unknown): v is string {
  return (
    typeof v === "string" &&
    v.startsWith("data:image/") &&
    v.length <= MAX_IMAGE_CHARS
  );
}

export function cleanText(v: unknown, max: number): string {
  return String(v ?? "").slice(0, max);
}

/** Public profile payload used by /profile/[username] and the profile page. */
export async function getPublicProfile(db: AppDb, username: string) {
  const [user] = await db.select().from(users).where(ilike(users.username, username));
  if (!user) return null;
  const sessionLike = { userId: user.id, username: user.username, isAdmin: user.isAdmin } as _JWT;
  const [profile, extraRoles, userBadges] = await Promise.all([
    getProfile(db, user.id),
    getUserRoles(db, user.id),
    getUserBadges(db, user.id),
  ]);
  return {
    user: {
      id: user.id,
      uid: typeof user.uid === "number" ? user.uid : null,
      username: user.username,
      createdAt: user.createdAt as unknown as string,
      isOwner: Boolean(user.isAdmin),
    },
    roles: displayRoles(sessionLike, extraRoles),
    profile,
    badges: userBadges,
  };
}

export interface WallMessage {
  id: string;
  body: string;
  createdAt: string;
  authorId: string | null;
  authorUsername: string | null;
  authorAvatar: string | null;
  authorAvatarFrame: string;
  authorNickGlow: boolean;
  authorNickStyle: string;
  authorAvatarShape: string;
  authorShowOnline: boolean;
  authorLastSeen: string | null;
  authorStatus: string;
  authorNickColor: string;
  authorBadges: OwnedBadge[];
  canDelete: boolean;
}

/** Wall messages of a profile, oldest first, with author info and badges. */
export async function getWall(db: AppDb, wallUserId: string, viewer: _JWT): Promise<WallMessage[]> {
  const rows = await db
    .select({
      id: profileMessages.id,
      body: profileMessages.body,
      createdAt: profileMessages.createdAt,
      authorId: profileMessages.authorId,
      authorUsername: users.username,
      authorAvatar: profiles.avatarUrl,
      authorAvatarFrame: profiles.avatarFrame,
      authorNickGlow: profiles.nickGlow,
      authorNickStyle: profiles.nickStyle,
      authorAvatarShape: profiles.avatarShape,
      authorShowOnline: profiles.showOnline,
      authorLastSeen: profiles.lastSeen,
      authorStatus: profiles.statusText,
      authorNickColor: profiles.nickColor,
    })
    .from(profileMessages)
    .leftJoin(users, eq(profileMessages.authorId, users.id))
    .leftJoin(profiles, eq(profileMessages.authorId, profiles.userId))
    .where(eq(profileMessages.wallUserId, wallUserId))
    .orderBy(asc(profileMessages.createdAt));

  const authorIds = [...new Set(rows.map((r: (typeof rows)[number]) => r.authorId).filter(Boolean))] as string[];
  const badgeMap = await getBadgesForUsers(db, authorIds);
  return rows.map((r: (typeof rows)[number]) => ({
    id: r.id,
    body: r.body,
    createdAt: r.createdAt as unknown as string,
    authorId: r.authorId,
    authorUsername: r.authorUsername,
    authorAvatar: r.authorAvatar,
    authorAvatarFrame: r.authorAvatarFrame || "none",
    authorNickGlow: Boolean(r.authorNickGlow),
    authorNickStyle: r.authorNickStyle || "default",
    authorAvatarShape: r.authorAvatarShape || "round",
    authorShowOnline: r.authorShowOnline !== false,
    authorLastSeen: r.authorLastSeen ? new Date(r.authorLastSeen as unknown as string).toISOString() : null,
    authorStatus: r.authorStatus || "",
    authorNickColor: r.authorNickColor || "",
    authorBadges: (r.authorId && badgeMap.get(r.authorId)) || [],
    canDelete: Boolean(
      r.authorId && (r.authorId === viewer.userId || wallUserId === viewer.userId || isOwner(viewer))
    ),
  }));
}
