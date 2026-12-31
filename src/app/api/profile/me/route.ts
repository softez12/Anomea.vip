import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { users } from "@/db/schema";
import {
  AVATAR_FRAMES,
  getProfile,
  upsertProfile,
  isHexColor,
  isImageDataUrl,
  cleanText,
  type ProfileData,
} from "@/lib/profile";
import { THEME_IDS, PROFILE_STYLE_IDS, WEATHERS, SITE_BG_IDS, PET_SKIN_IDS, NICK_STYLE_IDS, FONT_STYLE_IDS, CARD_STYLE_IDS, UI_RADIUS_IDS, AVATAR_SHAPE_IDS, BANNER_FX_IDS, BG_PRESET_IDS, BANNER_POSITION_IDS, BIO_ALIGN_IDS, PET_SPECIES_IDS } from "@/lib/appearance";
import { evaluateAchievements, getUserBadges } from "@/lib/achievements";

/** GET — my extended profile + site preferences + earned badges. */
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    await ensureSchema();
    const db = await getDb();
    const [profile, badgesOwned] = await Promise.all([
      getProfile(db, session.userId),
      getUserBadges(db, session.userId),
    ]);
    return NextResponse.json({ profile, badges: badgesOwned, username: session.username });
  } catch (err) {
    console.error("profile me failed:", err);
    return NextResponse.json({ error: "Не удалось загрузить профиль" }, { status: 500 });
  }
}

/**
 * PATCH — update my profile / appearance.
 * Body (all optional): bio, bioColor, nickColor ("" resets), socialLink,
 * avatarUrl, bannerUrl (data URL or null to clear), style, theme, weather,
 * petEnabled. Unknown/invalid values are ignored field-by-field.
 */
export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));

  const patch: Partial<ProfileData> = {};
  if (typeof body.bio === "string") patch.bio = cleanText(body.bio, 280);
  if (isHexColor(body.bioColor)) patch.bioColor = body.bioColor;
  if (body.nickColor === "" || isHexColor(body.nickColor)) patch.nickColor = body.nickColor;
  if (typeof body.socialLink === "string") patch.socialLink = cleanText(body.socialLink.trim(), 120);
  if (typeof body.tgLink === "string") patch.tgLink = cleanText(body.tgLink.trim(), 120);
  if (typeof body.youtubeLink === "string") patch.youtubeLink = cleanText(body.youtubeLink.trim(), 120);
  if (typeof body.discordLink === "string") patch.discordLink = cleanText(body.discordLink.trim(), 120);
  if (typeof body.vkLink === "string") patch.vkLink = cleanText(body.vkLink.trim(), 120);
  if (typeof body.avatarFrame === "string" && (AVATAR_FRAMES as readonly string[]).includes(body.avatarFrame)) {
    patch.avatarFrame = body.avatarFrame;
  }
  if (body.avatarUrl === null || isImageDataUrl(body.avatarUrl)) patch.avatarUrl = body.avatarUrl;
  if (body.bannerUrl === null || isImageDataUrl(body.bannerUrl)) patch.bannerUrl = body.bannerUrl;
  if (typeof body.style === "string" && PROFILE_STYLE_IDS.includes(body.style)) patch.style = body.style;
  if (typeof body.theme === "string" && THEME_IDS.includes(body.theme)) patch.theme = body.theme;
  if (typeof body.weather === "string" && (WEATHERS as readonly string[]).includes(body.weather)) {
    patch.weather = body.weather;
  }
  if (typeof body.petEnabled === "boolean") patch.petEnabled = body.petEnabled;
  if (typeof body.statusText === "string") patch.statusText = cleanText(body.statusText.trim(), 48);
  if (typeof body.bannerDim === "number" && Number.isFinite(body.bannerDim)) {
    patch.bannerDim = Math.min(70, Math.max(0, Math.floor(body.bannerDim)));
  }
  if (typeof body.nickGlow === "boolean") patch.nickGlow = body.nickGlow;
  if (typeof body.weatherIntensity === "number" && Number.isFinite(body.weatherIntensity)) {
    patch.weatherIntensity = Math.min(150, Math.max(30, Math.floor(body.weatherIntensity)));
  }
  if (typeof body.petSize === "number" && Number.isFinite(body.petSize)) {
    patch.petSize = Math.min(96, Math.max(36, Math.floor(body.petSize)));
  }
  if (typeof body.animationsOff === "boolean") patch.animationsOff = body.animationsOff;
  if (typeof body.siteBg === "string" && (SITE_BG_IDS as readonly string[]).includes(body.siteBg)) patch.siteBg = body.siteBg;
  if (typeof body.petSkin === "string" && (PET_SKIN_IDS as readonly string[]).includes(body.petSkin)) patch.petSkin = body.petSkin;
  if (typeof body.nickStyle === "string" && (NICK_STYLE_IDS as readonly string[]).includes(body.nickStyle)) patch.nickStyle = body.nickStyle;
  if (typeof body.cursorGlow === "boolean") patch.cursorGlow = body.cursorGlow;
  if (typeof body.fontStyle === "string" && (FONT_STYLE_IDS as readonly string[]).includes(body.fontStyle)) patch.fontStyle = body.fontStyle;
  if (body.accent1 === "" || isHexColor(body.accent1)) patch.accent1 = body.accent1;
  if (body.accent2 === "" || isHexColor(body.accent2)) patch.accent2 = body.accent2;
  if (body.bgUrl === null || isImageDataUrl(body.bgUrl)) patch.bgUrl = body.bgUrl;
  if (typeof body.cardStyle === "string" && (CARD_STYLE_IDS as readonly string[]).includes(body.cardStyle)) patch.cardStyle = body.cardStyle;
  if (typeof body.uiRadius === "string" && (UI_RADIUS_IDS as readonly string[]).includes(body.uiRadius)) patch.uiRadius = body.uiRadius;
  if (typeof body.cursorRing === "boolean") patch.cursorRing = body.cursorRing;
  if (typeof body.avatarShape === "string" && (AVATAR_SHAPE_IDS as readonly string[]).includes(body.avatarShape)) patch.avatarShape = body.avatarShape;
  if (typeof body.bannerFx === "string" && (BANNER_FX_IDS as readonly string[]).includes(body.bannerFx)) patch.bannerFx = body.bannerFx;
  if (body.profileTint === "" || isHexColor(body.profileTint)) patch.profileTint = body.profileTint;
  if (typeof body.showOnline === "boolean") patch.showOnline = body.showOnline;
  if (typeof body.hideBadges === "boolean") patch.hideBadges = body.hideBadges;
  if (typeof body.petActive === "boolean") patch.petActive = body.petActive;
  if (typeof body.glowIntensity === "number" && Number.isFinite(body.glowIntensity)) {
    patch.glowIntensity = Math.min(100, Math.max(20, Math.floor(body.glowIntensity)));
  }
  if (typeof body.wallOpen === "boolean") patch.wallOpen = body.wallOpen;
  if (typeof body.showStats === "boolean") patch.showStats = body.showStats;
  if (typeof body.bgPreset === "string" && (BG_PRESET_IDS as readonly string[]).includes(body.bgPreset)) patch.bgPreset = body.bgPreset;
  if (typeof body.bgDim === "number" && Number.isFinite(body.bgDim)) {
    patch.bgDim = Math.min(97, Math.max(40, Math.floor(body.bgDim)));
  }
  if (typeof body.bgBlur === "number" && Number.isFinite(body.bgBlur)) {
    patch.bgBlur = Math.min(12, Math.max(0, Math.floor(body.bgBlur)));
  }
  if (typeof body.bannerPos === "string" && (BANNER_POSITION_IDS as readonly string[]).includes(body.bannerPos)) patch.bannerPos = body.bannerPos;
  if (typeof body.bioAlign === "string" && (BIO_ALIGN_IDS as readonly string[]).includes(body.bioAlign)) patch.bioAlign = body.bioAlign;
  if (typeof body.avatarSize === "number" && Number.isFinite(body.avatarSize)) {
    patch.avatarSize = Math.min(176, Math.max(72, Math.floor(body.avatarSize)));
  }
  if (typeof body.petSpecies === "string" && (PET_SPECIES_IDS as readonly string[]).includes(body.petSpecies)) patch.petSpecies = body.petSpecies;
  if (typeof body.cursorSparkles === "boolean") patch.cursorSparkles = body.cursorSparkles;
  if (typeof body.bannerBlur === "number" && Number.isFinite(body.bannerBlur)) {
    patch.bannerBlur = Math.min(8, Math.max(0, Math.floor(body.bannerBlur)));
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "Нет данных для сохранения" }, { status: 400 });
  }

  try {
    await ensureSchema();
    const db = await getDb();
    const profile = await upsertProfile(db, session.userId, patch);
    await evaluateAchievements(db, session);
    const badgesOwned = await getUserBadges(db, session.userId);
    const [user] = await db.select({ createdAt: users.createdAt }).from(users).where(eq(users.id, session.userId));
    return NextResponse.json({ profile, badges: badgesOwned, createdAt: user?.createdAt ?? null });
  } catch (err) {
    console.error("profile update failed:", err);
    return NextResponse.json({ error: "Не удалось сохранить профиль" }, { status: 500 });
  }
}
