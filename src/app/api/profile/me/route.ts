import { NextRequest, NextResponse } from "next/server";
import { eq, ilike } from "drizzle-orm";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { getSession, signToken } from "@/lib/auth";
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
    const [profile, badgesOwned, me] = await Promise.all([
      getProfile(db, session.userId),
      getUserBadges(db, session.userId),
      db.select({ usernameChanges: users.usernameChanges }).from(users).where(eq(users.id, session.userId)),
    ]);
    const changesLeft = Math.max(0, 3 - (me[0]?.usernameChanges ?? 0));
    return NextResponse.json({ profile, badges: badgesOwned, username: session.username, usernameChangesLeft: changesLeft });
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

  // --- Account security: password change (current password required) ---
  if (typeof body.currentPassword === "string" || typeof body.newPassword === "string") {
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    if (!currentPassword || newPassword.length < 6) {
      return NextResponse.json({ error: "Новый пароль должен быть не короче 6 символов" }, { status: 400 });
    }
    await ensureSchema();
    const db = await getDb();
    const [user] = await db.select({ password: users.password }).from(users).where(eq(users.id, session.userId));
    if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
      return NextResponse.json({ error: "Текущий пароль неверный" }, { status: 401 });
    }
    await db.update(users).set({ password: await bcrypt.hash(newPassword, 12) }).where(eq(users.id, session.userId));
    return NextResponse.json({ success: true, message: "Пароль изменён" });
  }

  // --- Username change (at most 3 times) ---
  if (typeof body.username === "string") {
    const newName = body.username.trim();
    if (newName.length < 3 || newName.length > 24 || /\s/.test(newName)) {
      return NextResponse.json({ error: "Имя должно быть 3–24 символа без пробелов" }, { status: 400 });
    }
    const reserved = (process.env.ADMIN_USERNAME || "ShowYT").trim().toLowerCase();
    if (newName.toLowerCase() === reserved && newName.toLowerCase() !== session.username.trim().toLowerCase()) {
      return NextResponse.json({ error: "Это имя недоступно" }, { status: 400 });
    }
    await ensureSchema();
    const db = await getDb();
    const [me] = await db.select({ username: users.username, usernameChanges: users.usernameChanges }).from(users).where(eq(users.id, session.userId));
    if (!me) return NextResponse.json({ error: "Пользователь не найден" }, { status: 404 });
    if (newName === me.username) {
      return NextResponse.json({ error: "Новое имя совпадает с текущим" }, { status: 400 });
    }
    if (me.usernameChanges >= 3) {
      return NextResponse.json({ error: "Лимит смен имени исчерпан (максимум 3)" }, { status: 403 });
    }
    const [taken] = await db.select({ id: users.id }).from(users).where(ilike(users.username, newName));
    if (taken && taken.id !== session.userId) {
      return NextResponse.json({ error: "Это имя уже занято" }, { status: 409 });
    }
    await db.update(users).set({ username: newName, usernameChanges: me.usernameChanges + 1 }).where(eq(users.id, session.userId));
    const token = await signToken({ userId: session.userId, username: newName, isAdmin: session.isAdmin });
    const cookieStore = await cookies();
    cookieStore.set("anomea_token", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 60 * 60 * 24 * 7 });
    return NextResponse.json({ success: true, username: newName, usernameChangesLeft: Math.max(0, 3 - (me.usernameChanges + 1)) });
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
