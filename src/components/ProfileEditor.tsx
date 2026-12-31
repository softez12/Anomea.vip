"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Avatar from "./Avatar";
import BadgeIcon, { type BadgeLike } from "./BadgeIcon";
import {
  PROFILE_STYLES,
  THEME_PRESETS,
  SITE_BGS,
  PET_SKINS,
  NICK_STYLES,
  FONT_STYLES,
  CARD_STYLES,
  UI_RADII,
  AVATAR_SHAPES,
  BANNER_FXS,
  BG_PRESETS,
  BANNER_POSITIONS,
  BIO_ALIGNS,
  PET_SPECIES,
  styleGradient,
  applyAppearance,
  type Weather,
  type SitePrefs,
} from "@/lib/appearance";
import type { ProfileData } from "@/lib/profile";
import { SOCIALS, SocialChips, SocialIcon } from "./SocialLinks";

interface Props {
  username: string;
  /** Fired on instant-apply settings so the shell updates theme/weather/pet live. */
  onPrefsChange?: (p: SitePrefs) => void;
}

const COLOR_PRESETS = ["#f5f2fb", "#b8a2ff", "#7dd3fc", "#22d3ee", "#34d399", "#a9d8c0", "#fbbf24", "#fb923c", "#f87171", "#fda4af"];

const AVATAR_FRAME_OPTIONS = [
  { id: "none", label: "Без рамки" },
  { id: "gradient", label: "Градиент" },
  { id: "gold", label: "Золото" },
  { id: "neon", label: "Неон" },
  { id: "rainbow", label: "Радуга" },
  { id: "ice", label: "Лёд" },
  { id: "fire", label: "Огонь" },
  { id: "crystal", label: "Кристалл" },
  { id: "ocean", label: "Океан" },
  { id: "galaxy", label: "Галактика" },
  { id: "mint", label: "Мята" },
  { id: "rose", label: "Роза" },
];

const SOCIAL_KEYS = { tg: "tgLink", youtube: "youtubeLink", discord: "discordLink", vk: "vkLink" } as const;

/** Gradient thumbnails for CSS-only background scenes. */
const BG_CSS_THUMBS: Record<string, string> = {
  aurora:
    "radial-gradient(ellipse at 20% 20%, rgba(45,212,191,.55), transparent 55%), radial-gradient(ellipse at 80% 30%, rgba(167,139,250,.5), transparent 55%), radial-gradient(ellipse at 50% 90%, rgba(244,114,182,.4), transparent 60%), #0b0a12",
  waves:
    "repeating-radial-gradient(circle at 50% 120%, rgba(125,211,252,.35) 0 2px, transparent 2px 18px), linear-gradient(160deg,#082f49,#0c0b12)",
};

/** Downscale an uploaded image on the client and return a compact jpeg data URL. */
async function fileToDataUrl(file: File, maxDim: number, quality = 0.8): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas unavailable");
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Switch({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onToggle}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300 ${on ? "bg-[#a086ff]" : "bg-white/10"}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-300 ${on ? "left-[22px]" : "left-0.5"}`}
      />
    </button>
  );
}

function ColorPicker({
  label,
  value,
  allowReset,
  onChange,
}: {
  label: string;
  value: string;
  allowReset?: boolean;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <p className="label mb-2.5 block">{label}</p>
      <div className="flex flex-wrap items-center gap-2">
        {COLOR_PRESETS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Цвет ${c}`}
            onClick={() => onChange(c)}
            className={`h-8 w-8 rounded-full border-2 transition-transform duration-200 hover:scale-110 ${value === c ? "border-white" : "border-white/15"}`}
            style={{ background: c }}
          />
        ))}
        <label className="relative h-8 w-8 cursor-pointer overflow-hidden rounded-full border border-white/20" title="Свой цвет">
          <span className="flex h-full w-full items-center justify-center bg-[conic-gradient(#f87171,#fbbf24,#34d399,#38bdf8,#a78bfa,#f87171)] text-[13px] font-bold text-white">+</span>
          <input
            type="color"
            value={value || "#b8a2ff"}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label="Свой цвет"
          />
        </label>
        {allowReset && value && (
          <button type="button" onClick={() => onChange("")} className="text-xs text-[#958ea5] underline-offset-2 hover:text-white hover:underline">
            Сброс
          </button>
        )}
      </div>
    </div>
  );
}

export default function ProfileEditor({ username, onPrefsChange }: Props) {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [badges, setBadges] = useState<BadgeLike[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [busyImage, setBusyImage] = useState<"avatar" | "banner" | "bg" | null>(null);
  const [usernameChangesLeft, setUsernameChangesLeft] = useState<number | null>(null);
  const [newUsername, setNewUsername] = useState("");
  const [pwCurrent, setPwCurrent] = useState("");
  const [pwNew, setPwNew] = useState("");
  const [pwConfirm, setPwConfirm] = useState("");
  const [secBusy, setSecBusy] = useState(false);
  const [secError, setSecError] = useState("");
  const [secOk, setSecOk] = useState("");

  const changeUsername = async () => {
    setSecBusy(true);
    setSecError("");
    setSecOk("");
    try {
      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: newUsername.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSecError(json.error || "Не удалось сменить имя");
        return;
      }
      setSecOk(`Имя изменено на ${json.username}. Страница перезагружается…`);
      setTimeout(() => window.location.reload(), 900);
    } catch {
      setSecError("Нет соединения");
    } finally {
      setSecBusy(false);
    }
  };

  const changePassword = async () => {
    setSecError("");
    setSecOk("");
    if (pwNew.length < 6) {
      setSecError("Новый пароль должен быть не короче 6 символов");
      return;
    }
    if (pwNew !== pwConfirm) {
      setSecError("Новый пароль и подтверждение не совпадают");
      return;
    }
    setSecBusy(true);
    try {
      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: pwCurrent, newPassword: pwNew }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSecError(json.error || "Не удалось сменить пароль");
        return;
      }
      setPwCurrent("");
      setPwNew("");
      setPwConfirm("");
      setSecOk("Пароль успешно изменён");
    } catch {
      setSecError("Нет соединения");
    } finally {
      setSecBusy(false);
    }
  };

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await fetch("/api/profile/me");
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Не удалось загрузить профиль");
        return;
      }
      setProfile(json.profile);
      setBadges(json.badges || []);
      setUsernameChangesLeft(typeof json.usernameChangesLeft === "number" ? json.usernameChangesLeft : null);
      if (typeof json.username === "string") setNewUsername(json.username);
    } catch {
      setError("Нет соединения");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const patchLocal = (patch: Partial<ProfileData>) => setProfile((p) => (p ? { ...p, ...patch } : p));

  const save = async (patch: Partial<ProfileData>, silent = false) => {
    if (!silent) {
      setSaving(true);
      setStatus("");
    }
    try {
      const res = await fetch("/api/profile/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Не удалось сохранить");
        return false;
      }
      if (!json.profile) {
        setError("Сессия могла устареть. Обновите страницу и попробуйте ещё раз.");
        return false;
      }
      // Silent field-level saves must NOT replace local state: several can be
      // in flight at once and an older response would revert fresh edits
      // ("всё пропадает"). Local state is already correct (optimistic);
      // only the full save-bar syncs authoritatively from the server.
      if (!silent) setProfile(json.profile);
      setBadges(json.badges || []);
      onPrefsChange?.({
        theme: json.profile.theme,
        weather: json.profile.weather,
        petEnabled: json.profile.petEnabled,
        weatherIntensity: json.profile.weatherIntensity,
        petSize: json.profile.petSize,
        animationsOff: json.profile.animationsOff,
        siteBg: json.profile.siteBg,
        petSkin: json.profile.petSkin,
        cursorGlow: json.profile.cursorGlow,
        fontStyle: json.profile.fontStyle,
        accent1: json.profile.accent1,
        accent2: json.profile.accent2,
        bgUrl: json.profile.bgUrl,
        cardStyle: json.profile.cardStyle,
        uiRadius: json.profile.uiRadius,
        cursorRing: json.profile.cursorRing,
        petActive: json.profile.petActive,
        glowIntensity: json.profile.glowIntensity,
        bgPreset: json.profile.bgPreset,
        bgDim: json.profile.bgDim,
        bgBlur: json.profile.bgBlur,
        petSpecies: json.profile.petSpecies,
        cursorSparkles: json.profile.cursorSparkles,
      });
      if (!silent) setStatus("Сохранено");
      return true;
    } catch {
      setError("Нет соединения. Попробуйте ещё раз.");
      return false;
    } finally {
      if (!silent) setSaving(false);
    }
  };

  const onImage = async (kind: "avatar" | "banner" | "bg", file: File | undefined) => {
    if (!file) return;
    setBusyImage(kind);
    setError("");
    try {
      const dataUrl = await fileToDataUrl(file, kind === "avatar" ? 192 : 1200, kind === "avatar" ? 0.78 : 0.82);
      await save(kind === "avatar" ? { avatarUrl: dataUrl } : kind === "banner" ? { bannerUrl: dataUrl } : { bgUrl: dataUrl }, true);
    } catch {
      setError("Не удалось прочитать картинку. Попробуйте другую.");
    } finally {
      setBusyImage(null);
    }
  };

  if (loading) return <p className="py-14 text-center text-xs text-[#958ea5]">Загрузка профиля…</p>;
  if (error && !profile) {
    return (
      <div className="card-quiet p-8 text-center">
        <p className="text-sm text-[#e9a4af]">{error}</p>
        <button onClick={load} className="btn btn-ghost mt-4 rounded-full px-5 py-2.5 text-xs">Попробовать ещё раз</button>
      </div>
    );
  }
  if (!profile) return null;

  /** Apply a settings patch to the shell right now (live preview) — saving is separate. */
  const applyInstant = (patch: Partial<ProfileData>) => {
    patchLocal(patch);
    const merged = { ...profile, ...patch };
    onPrefsChange?.({
      theme: merged.theme,
      weather: merged.weather as Weather,
      petEnabled: merged.petEnabled,
      weatherIntensity: merged.weatherIntensity,
      petSize: merged.petSize,
      animationsOff: merged.animationsOff,
      siteBg: merged.siteBg,
      petSkin: merged.petSkin,
      cursorGlow: merged.cursorGlow,
      fontStyle: merged.fontStyle,
      accent1: merged.accent1,
      accent2: merged.accent2,
      bgUrl: merged.bgUrl,
      cardStyle: merged.cardStyle,
      uiRadius: merged.uiRadius,
      cursorRing: merged.cursorRing,
      petActive: merged.petActive,
      glowIntensity: merged.glowIntensity,
      bgPreset: merged.bgPreset,
      bgDim: merged.bgDim,
      bgBlur: merged.bgBlur,
      petSpecies: merged.petSpecies,
      cursorSparkles: merged.cursorSparkles,
    });
  };

  const chooseTheme = (id: string) => {
    applyInstant({ theme: id });
    applyAppearance(id); // instant preview across the whole cabinet
    save({ theme: id }, true);
  };

  const chooseWeather = (weather: Weather) => {
    applyInstant({ weather });
    save({ weather }, true);
  };

  const togglePet = () => {
    const petEnabled = !profile.petEnabled;
    applyInstant({ petEnabled });
    save({ petEnabled }, true);
  };

  return (
    <div className="space-y-6">
      {/* ─── Live preview ─── */}
      <div className="card">
        <div
          className="relative aspect-[21/8] min-h-[140px] w-full overflow-hidden rounded-t-[19px]"
          style={profile.bannerUrl ? undefined : { background: styleGradient(profile.style) }}
        >
          {profile.bannerUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.bannerUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
          )}
          <div aria-hidden className="absolute inset-0 bg-black" style={{ opacity: profile.bannerDim / 100 }} />
          {profile.bannerFx !== "none" && <div aria-hidden className={`banner-fx banner-fx-${profile.bannerFx}`} />}
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0c0b10]/70 via-transparent to-transparent" />
          <div className="absolute right-4 top-4">
            <Link href={`/profile/${encodeURIComponent(username)}`} className="btn btn-ghost rounded-full bg-[#0c0b10]/50 px-4 py-2 text-[11px] backdrop-blur-sm">
              Как видят другие ↗
            </Link>
          </div>
        </div>
        <div className="relative px-6 pb-6 md:px-8">
          <div className="-mt-12 mb-4 md:-mt-14">
            <span className="inline-block rounded-full bg-[#14121c] p-1" style={{ width: profile.avatarSize + 8, height: profile.avatarSize + 8 }}>
              <Avatar username={username} avatarUrl={profile.avatarUrl} nickColor={profile.nickColor} frame={profile.avatarFrame} shape={profile.avatarShape} className="h-full w-full text-3xl" />
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h2
              className={`text-2xl font-semibold tracking-[-0.03em] ${
                profile.nickStyle === "italic" ? "italic" : profile.nickStyle === "upper" ? "uppercase" : profile.nickStyle === "under" ? "underline decoration-2 underline-offset-4" : profile.nickStyle === "bold" ? "font-black" : ""
              }`}
              style={{
                color: profile.nickColor || "#f5f2fb",
                textShadow: profile.nickGlow && profile.nickColor ? `0 0 20px ${profile.nickColor}` : undefined,
              }}
            >
              {username}
            </h2>
            {profile.statusText && (
              <span className="rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 text-xs text-[#d1c9e0]">{profile.statusText}</span>
            )}
          </div>
          {profile.bio ? (
            <p className="mt-2 max-w-xl whitespace-pre-wrap text-sm leading-relaxed" style={{ color: profile.bioColor, textAlign: profile.bioAlign === "center" ? "center" : "left" }}>
              {profile.bio}
            </p>
          ) : (
            <p className="mt-2 text-sm text-[#837b96]">Добавьте описание профиля ниже — и получите значок «Красивый».</p>
          )}
          <div className="mt-4">
            <SocialChips values={profile} legacy={profile.socialLink} />
          </div>
          {badges.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2.5">
              {badges.map((b) => (
                <BadgeIcon key={b.id} badge={b} size="md" />
              ))}
            </div>
          )}
        </div>
      </div>

      {error && <p className="card-quiet border-[#e9a4af]/25 p-4 text-center text-sm text-[#e9a4af]">{error}</p>}

      {/* ─── Media ─── */}
      <section className="card p-6 md:p-7">
        <p className="label mb-1">Картинки</p>
        <h3 className="mb-6 text-lg font-semibold">Аватар и баннер</h3>
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <div className="mb-3 flex items-center gap-4">
              <Avatar username={username} avatarUrl={profile.avatarUrl} nickColor={profile.nickColor} frame={profile.avatarFrame} className="h-16 w-16 text-xl" />
              <div className="text-xs leading-relaxed text-[#958ea5]">
                <p className="font-medium text-[#d1c9e0]">Аватарка</p>
                <p>Квадратная картинка, сожмётся автоматически</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="btn btn-sand cursor-pointer rounded-full px-4 py-2 text-xs">
                {busyImage === "avatar" ? "Загрузка…" : "Загрузить"}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => onImage("avatar", e.target.files?.[0])} />
              </label>
              {profile.avatarUrl && (
                <button type="button" onClick={() => save({ avatarUrl: null }, true)} className="btn btn-ghost rounded-full px-4 py-2 text-xs">Убрать</button>
              )}
            </div>
            <p className="label mb-2.5 mt-6 block">Рамка аватарки</p>
            <div className="flex flex-wrap gap-2">
              {AVATAR_FRAME_OPTIONS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => { patchLocal({ avatarFrame: f.id }); save({ avatarFrame: f.id }, true); }}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] transition-all ${
                    profile.avatarFrame === f.id ? "border-white/40 bg-white/[0.07] text-white" : "border-white/10 text-[#958ea5] hover:text-white"
                  }`}
                >
                  <Avatar username={username} avatarUrl={profile.avatarUrl} nickColor={profile.nickColor} frame={f.id} shape={profile.avatarShape} className="h-6 w-6 text-[10px]" />
                  {f.label}
                </button>
              ))}
            </div>
            <p className="label mb-2.5 mt-6 block">Форма аватарки</p>
            <div className="flex flex-wrap gap-2">
              {AVATAR_SHAPES.map((sh) => (
                <button
                  key={sh.id}
                  type="button"
                  onClick={() => { patchLocal({ avatarShape: sh.id }); save({ avatarShape: sh.id }, true); }}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] transition-all ${
                    profile.avatarShape === sh.id ? "border-white/40 bg-white/[0.07] text-white" : "border-white/10 text-[#958ea5] hover:text-white"
                  }`}
                >
                  <Avatar username={username} avatarUrl={profile.avatarUrl} nickColor={profile.nickColor} frame={profile.avatarFrame} shape={sh.id} className="h-6 w-6 text-[10px]" />
                  {sh.label}
                </button>
              ))}
            </div>
            <label className="label mb-2 mt-6 block" htmlFor="avatar-size">Размер аватарки в профиле · {profile.avatarSize}px</label>
            <input
              id="avatar-size"
              type="range"
              min={72}
              max={176}
              step={4}
              value={profile.avatarSize}
              onChange={(e) => patchLocal({ avatarSize: Number(e.target.value) })}
              onPointerUp={(e) => save({ avatarSize: Number(e.currentTarget.value) }, true)}
              className="w-full accent-[#a086ff]"
            />
          </div>
          <div>
            <div className="mb-3">
              <div
                className="relative aspect-[21/8] w-full overflow-hidden rounded-xl border border-white/10"
                style={profile.bannerUrl ? undefined : { background: styleGradient(profile.style) }}
              >
                {profile.bannerUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.bannerUrl} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: profile.bannerPos === "top" ? "50% 0%" : profile.bannerPos === "bottom" ? "50% 100%" : "50% 50%", filter: profile.bannerBlur ? `blur(${profile.bannerBlur}px)` : undefined }} />
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="btn btn-sand cursor-pointer rounded-full px-4 py-2 text-xs">
                {busyImage === "banner" ? "Загрузка…" : "Загрузить баннер"}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => onImage("banner", e.target.files?.[0])} />
              </label>
              {profile.bannerUrl && (
                <button type="button" onClick={() => save({ bannerUrl: null }, true)} className="btn btn-ghost rounded-full px-4 py-2 text-xs">Убрать</button>
              )}
            </div>
            <p className="mt-2 text-[11px] text-[#837b96]">Без баннера шапка берёт градиент стиля профиля</p>
            <p className="label mb-2.5 mt-5 block">Эффект баннера</p>
            <div className="flex flex-wrap gap-2">
              {BANNER_FXS.map((fx) => (
                <button
                  key={fx.id}
                  type="button"
                  onClick={() => { patchLocal({ bannerFx: fx.id }); save({ bannerFx: fx.id }, true); }}
                  className={`rounded-full border px-4 py-2 text-xs transition-all ${
                    profile.bannerFx === fx.id ? "border-white/40 bg-white/[0.07] text-white" : "border-white/10 text-[#958ea5] hover:text-white"
                  }`}
                >
                  {fx.label}
                </button>
              ))}
            </div>
            <p className="label mb-2.5 mt-5 block">Положение баннера</p>
            <div className="flex flex-wrap gap-2">
              {BANNER_POSITIONS.map((bp) => (
                <button
                  key={bp.id}
                  type="button"
                  onClick={() => { patchLocal({ bannerPos: bp.id }); save({ bannerPos: bp.id }, true); }}
                  className={`rounded-full border px-4 py-2 text-xs transition-all ${
                    profile.bannerPos === bp.id ? "border-white/40 bg-white/[0.07] text-white" : "border-white/10 text-[#958ea5] hover:text-white"
                  }`}
                >
                  {bp.label}
                </button>
              ))}
            </div>
            <label className="label mb-2 mt-5 block" htmlFor="banner-dim">Затемнение баннера · {profile.bannerDim}%</label>
            <input
              id="banner-dim"
              type="range"
              min={0}
              max={70}
              value={profile.bannerDim}
              onChange={(e) => patchLocal({ bannerDim: Number(e.target.value) })}
              onPointerUp={(e) => save({ bannerDim: Number(e.currentTarget.value) }, true)}
              className="w-full accent-[#a086ff]"
            />
            <label className="label mb-2 mt-5 block" htmlFor="banner-blur">Размытие баннера · {profile.bannerBlur}px</label>
            <input
              id="banner-blur"
              type="range"
              min={0}
              max={8}
              step={1}
              value={profile.bannerBlur}
              onChange={(e) => patchLocal({ bannerBlur: Number(e.target.value) })}
              onPointerUp={(e) => save({ bannerBlur: Number(e.currentTarget.value) }, true)}
              className="w-full accent-[#a086ff]"
            />
          </div>
        </div>
      </section>

      {/* ─── Style & text ─── */}
      <section className="card p-6 md:p-7">
        <p className="label mb-1">Стиль</p>
        <h3 className="mb-6 text-lg font-semibold">Шапка, цвета и текст</h3>

        <p className="label mb-2.5 block">Стиль профиля</p>
        <div className="mb-7 flex flex-wrap gap-2">
          {PROFILE_STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => patchLocal({ style: s.id })}
              className={`flex items-center gap-2.5 rounded-full border px-4 py-2 text-xs transition-all ${
                profile.style === s.id ? "border-white/40 bg-white/[0.07] text-white" : "border-white/10 text-[#958ea5] hover:text-white"
              }`}
            >
              <span className="h-4 w-7 rounded-full" style={{ background: s.gradient }} />
              {s.label}
            </button>
          ))}
        </div>

        <div className="mb-7">
          <label className="label mb-2 block" htmlFor="profile-status">Статус</label>
          <input
            id="profile-status"
            type="text"
            value={profile.statusText}
            maxLength={48}
            onChange={(e) => patchLocal({ statusText: e.target.value })}
            placeholder="Свой статус со смайлом…"
            className="field h-12 w-full px-4 text-sm"
          />
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {["🎮 В игре", "😎 Чилю", "🌙 Не беспокоить", "🔥 В катке", "🛠️ Пишу конфиг", "👑 Босс", "💤 AFK", "🐸 Ква!"].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => patchLocal({ statusText: preset })}
                className={`rounded-full border px-3 py-1.5 text-[11px] transition-all ${
                  profile.statusText === preset ? "border-white/40 bg-white/[0.07] text-white" : "border-white/10 text-[#958ea5] hover:text-white"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <label className="label mb-2 block" htmlFor="profile-bio">Описание</label>
            <textarea
              id="profile-bio"
              value={profile.bio}
              maxLength={280}
              rows={4}
              onChange={(e) => patchLocal({ bio: e.target.value })}
              placeholder="Пару слов о себе…"
              className="field w-full resize-y px-4 py-3 text-sm leading-relaxed"
              style={{ color: profile.bioColor }}
            />
            <p className="mt-1 text-right text-[10px] text-[#6f6884]">{profile.bio.length} / 280</p>
            <div className="mt-3 flex items-center gap-2">
              <span className="text-[11px] text-[#837b96]">Выравнивание:</span>
              {BIO_ALIGNS.map((ba) => (
                <button
                  key={ba.id}
                  type="button"
                  onClick={() => { patchLocal({ bioAlign: ba.id }); save({ bioAlign: ba.id }, true); }}
                  className={`rounded-full border px-3 py-1.5 text-[11px] transition-all ${
                    profile.bioAlign === ba.id ? "border-white/40 bg-white/[0.07] text-white" : "border-white/10 text-[#958ea5] hover:text-white"
                  }`}
                >
                  {ba.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="label mb-2 block">Соцсети</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {SOCIALS.map((soc) => (
                <label key={soc.id} className="field flex h-12 items-center gap-2.5 px-3.5">
                  <span className="shrink-0 text-[#b9b1c9]"><SocialIcon id={soc.id} /></span>
                  <input
                    type="text"
                    value={profile[SOCIAL_KEYS[soc.id]]}
                    maxLength={120}
                    onChange={(e) => patchLocal({ [SOCIAL_KEYS[soc.id]]: e.target.value } as Partial<ProfileData>)}
                    placeholder={soc.placeholder}
                    aria-label={soc.label}
                    className="w-full min-w-0 bg-transparent text-sm outline-none"
                  />
                </label>
              ))}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-[#837b96]">
              Любая из соцсетей вместе с аватарой, баннером и описанием даёт значок «Голд» 👑
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <ColorPicker label="Цвет ника" value={profile.nickColor} allowReset onChange={(v) => patchLocal({ nickColor: v })} />
          <ColorPicker label="Цвет описания" value={profile.bioColor} onChange={(v) => patchLocal({ bioColor: v })} />
        </div>
        <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
          <div>
            <p className="text-sm font-medium text-[#f5f2fb]">Свечение ника</p>
            <p className="text-[11px] text-[#837b96]">Неоновая подсветка ника в профиле и чате</p>
          </div>
          <Switch label="Свечение ника" on={profile.nickGlow} onToggle={() => patchLocal({ nickGlow: !profile.nickGlow })} />
        </div>
        <div className="mt-6">
          <p className="label mb-2.5 block">Стиль ника</p>
          <div className="flex flex-wrap gap-2">
            {NICK_STYLES.map((ns) => (
              <button
                key={ns.id}
                type="button"
                onClick={() => { patchLocal({ nickStyle: ns.id }); save({ nickStyle: ns.id }, true); }}
                className={`rounded-full border px-4 py-2 text-xs transition-all ${
                  profile.nickStyle === ns.id ? "border-white/40 bg-white/[0.07] text-white" : "border-white/10 text-[#958ea5] hover:text-white"
                } ${ns.id === "italic" ? "italic" : ns.id === "upper" ? "uppercase" : ns.id === "under" ? "underline underline-offset-4" : ""}`}
              >
                {ns.label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <div>
            <p className="label mb-2 block">Оттенок страницы профиля</p>
            <div className="flex items-center gap-3">
              <input
                type="color"
                aria-label="Оттенок страницы профиля"
                value={profile.profileTint || "#a086ff"}
                onChange={(e) => patchLocal({ profileTint: e.target.value })}
                onBlur={(e) => save({ profileTint: e.target.value }, true)}
                className="h-10 w-16 cursor-pointer rounded-lg border border-white/15 bg-white/[0.03] p-1"
              />
              {profile.profileTint && (
                <button
                  type="button"
                  onClick={() => { patchLocal({ profileTint: "" }); save({ profileTint: "" }, true); }}
                  className="rounded-full border border-white/10 px-3 py-1.5 text-[11px] text-[#958ea5] transition-all hover:text-white"
                >
                  Сбросить оттенок
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
            <div>
              <p className="text-sm font-medium text-[#f5f2fb]">Показывать «в сети»</p>
              <p className="text-[11px] text-[#837b96]">Зелёная точка у аватарки в профиле и чате</p>
            </div>
            <Switch label="Показывать онлайн-статус" on={profile.showOnline} onToggle={() => { patchLocal({ showOnline: !profile.showOnline }); save({ showOnline: !profile.showOnline }, true); }} />
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
            <div>
              <p className="text-sm font-medium text-[#f5f2fb]">Скрыть значки достижений</p>
              <p className="text-[11px] text-[#837b96]">Шестиугольники не видны в публичном профиле</p>
            </div>
            <Switch label="Скрыть значки" on={profile.hideBadges} onToggle={() => { patchLocal({ hideBadges: !profile.hideBadges }); save({ hideBadges: !profile.hideBadges }, true); }} />
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
            <div>
              <p className="text-sm font-medium text-[#f5f2fb]">Стена открыта</p>
              <p className="text-[11px] text-[#837b96]">Другие могут писать вам на стену. Выкл — стена закрыта</p>
            </div>
            <Switch label="Стена открыта" on={profile.wallOpen} onToggle={() => { patchLocal({ wallOpen: !profile.wallOpen }); save({ wallOpen: !profile.wallOpen }, true); }} />
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
            <div>
              <p className="text-sm font-medium text-[#f5f2fb]">Показывать статистику</p>
              <p className="text-[11px] text-[#837b96]">Плашки «В круге с…», «Онлайн», «Значков» в профиле</p>
            </div>
            <Switch label="Показывать статистику" on={profile.showStats} onToggle={() => { patchLocal({ showStats: !profile.showStats }); save({ showStats: !profile.showStats }, true); }} />
          </div>
        </div>
      </section>

      {/* ─── Site appearance ─── */}
      <section className="card p-6 md:p-7">
        <p className="label mb-1">Настройки сайта</p>
        <h3 className="mb-6 text-lg font-semibold">Цвет, погода и пет</h3>

        <p className="label mb-2.5 block">Цвет сайта</p>
        <div className="mb-7 flex flex-wrap gap-2">
          {THEME_PRESETS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => chooseTheme(t.id)}
              className={`flex items-center gap-2.5 rounded-full border px-4 py-2 text-xs transition-all ${
                profile.theme === t.id ? "border-white/40 bg-white/[0.07] text-white" : "border-white/10 text-[#958ea5] hover:text-white"
              }`}
            >
              <span className="h-4 w-4 rounded-full" style={{ background: `linear-gradient(120deg, ${t.acc1}, ${t.acc2})` }} />
              {t.icon && <span aria-hidden>{t.icon}</span>}
              {t.label}
              {t.id === "violet" && (
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] uppercase tracking-wide text-white/70">
                  дефолт
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <p className="label mb-2.5 block">Погода</p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "none", label: "Нет погоды" },
                  { id: "snow", label: "❄️ Снег" },
                  { id: "rain", label: "🌧️ Дождь" },
                  { id: "stars", label: "⭐ Звёзды" },
                  { id: "petals", label: "🌸 Лепестки" },
                  { id: "leaves", label: "🍂 Листья" },
                  { id: "bubbles", label: "🫧 Пузыри" },
                  { id: "hearts", label: "💕 Сердечки" },
                ] as { id: Weather; label: string }[]
              ).map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => chooseWeather(w.id)}
                  className={`rounded-full border px-4 py-2 text-xs transition-all ${
                    profile.weather === w.id ? "border-white/40 bg-white/[0.07] text-white" : "border-white/10 text-[#958ea5] hover:text-white"
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/features/pet.jpg" alt="" width={40} height={40} className="h-10 w-10 rounded-full border border-white/15 object-cover" />
              <div>
                <p className="text-sm font-medium text-[#f5f2fb]">Пет за курсором</p>
                <p className="text-[11px] text-[#837b96]">Ходит за мышкой, ест мух и мемы. ПКМ рядом с ней — покормить 🍰</p>
              </div>
            </div>
            <Switch label="Пет за курсором" on={profile.petEnabled} onToggle={togglePet} />
          </div>
        </div>

        <div className="mt-7 grid gap-6 md:grid-cols-2">
          <div>
            <p className="label mb-2.5 block">Фон сайта</p>
            <div className="flex flex-wrap gap-2">
              {SITE_BGS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => { applyInstant({ siteBg: b.id }); save({ siteBg: b.id }, true); }}
                  className={`rounded-full border px-4 py-2 text-xs transition-all ${
                    profile.siteBg === b.id ? "border-white/40 bg-white/[0.07] text-white" : "border-white/10 text-[#958ea5] hover:text-white"
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="label mb-2.5 block">Шрифт заголовков</p>
            <div className="flex flex-wrap gap-2">
              {FONT_STYLES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => { applyInstant({ fontStyle: f.id }); save({ fontStyle: f.id }, true); }}
                  className={`rounded-full border px-4 py-2 text-xs transition-all ${
                    profile.fontStyle === f.id ? "border-white/40 bg-white/[0.07] text-white" : "border-white/10 text-[#958ea5] hover:text-white"
                  } ${f.id === "unbounded" ? "font-semibold" : ""}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-7">
          <p className="label mb-2.5 block">Питомец за курсором</p>
          <div className="mb-6 flex flex-wrap gap-2.5">
            {PET_SPECIES.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => { applyInstant({ petSpecies: sp.id }); save({ petSpecies: sp.id }, true); }}
                className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs transition-all ${
                  profile.petSpecies === sp.id ? "border-white/40 bg-white/[0.07] text-white" : "border-white/10 text-[#958ea5] hover:border-white/25 hover:text-white"
                }`}
              >
                {sp.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={sp.image} alt="" width={24} height={24} className="h-6 w-6 rounded-full object-cover" />
                ) : (
                  <span className="text-[19px] leading-none">{sp.emoji}</span>
                )}
                {sp.label}
              </button>
            ))}
          </div>
          <p className="label mb-2.5 block">Цветной фильтр питомца</p>
          <div className="flex flex-wrap gap-3">
            {PET_SKINS.map((skin) => (
              <button
                key={skin.id}
                type="button"
                onClick={() => { applyInstant({ petSkin: skin.id }); save({ petSkin: skin.id }, true); }}
                className={`group flex flex-col items-center gap-1.5 rounded-2xl border p-3 transition-all ${
                  profile.petSkin === skin.id ? "border-white/40 bg-white/[0.07]" : "border-white/10 hover:border-white/25"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/features/pet.jpg" alt="" width={48} height={48} className="h-12 w-12 rounded-full object-cover transition-transform group-hover:scale-110" style={{ filter: skin.filter }} />
                <span className={`text-[11px] ${profile.petSkin === skin.id ? "text-white" : "text-[#958ea5]"}`}>{skin.label}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-[#837b96]">Вид лягушки за курсором (работает, когда пет включён выше)</p>
        </div>

        <div className="mt-7 flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
          <div>
            <p className="text-sm font-medium text-[#f5f2fb]">Свечение за курсором</p>
            <p className="text-[11px] text-[#837b96]">Мягкий ореол цвета темы следует за мышкой по всему сайту</p>
          </div>
          <Switch
            label="Свечение за курсором"
            on={profile.cursorGlow}
            onToggle={() => {
              const cursorGlow = !profile.cursorGlow;
              applyInstant({ cursorGlow });
              save({ cursorGlow }, true);
            }}
          />
        </div>
        <div className="mt-5">
          <label className="label mb-2 block" htmlFor="glow-intensity">
            Яркость свечения · {profile.glowIntensity}%
          </label>
          <input
            id="glow-intensity"
            type="range"
            min={20}
            max={100}
            step={5}
            value={profile.glowIntensity}
            onChange={(e) => applyInstant({ glowIntensity: Number(e.target.value) })}
            onPointerUp={(e) => save({ glowIntensity: Number(e.currentTarget.value) }, true)}
            className="w-full accent-[#a086ff]"
          />
        </div>

        <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
          <div>
            <p className="text-sm font-medium text-[#f5f2fb]">Активный пет</p>
            <p className="text-[11px] text-[#837b96]">Экскурсии за мемами, друзья и болтовня. Выкл — лягушка просто тихо ходит следом</p>
          </div>
          <Switch
            label="Активный пет"
            on={profile.petActive}
            onToggle={() => {
              const petActive = !profile.petActive;
              applyInstant({ petActive });
              save({ petActive }, true);
            }}
          />
        </div>

        <div className="mt-7 grid gap-6 md:grid-cols-2">
          <div>
            <label className="label mb-2 block" htmlFor="weather-intensity">
              Плотность погоды · местами {profile.weatherIntensity}%
            </label>
            <input
              id="weather-intensity"
              type="range"
              min={30}
              max={150}
              step={10}
              value={profile.weatherIntensity}
              onChange={(e) => applyInstant({ weatherIntensity: Number(e.target.value) })}
              onPointerUp={(e) => save({ weatherIntensity: Number(e.currentTarget.value) }, true)}
              className="w-full accent-[#a086ff]"
            />
            <p className="mt-1 text-[11px] text-[#837b96]">Сколько снега или дождя на экране</p>
          </div>
          <div>
            <label className="label mb-2 block" htmlFor="pet-size">Размер пета · {profile.petSize}px</label>
            <input
              id="pet-size"
              type="range"
              min={36}
              max={96}
              step={4}
              value={profile.petSize}
              onChange={(e) => applyInstant({ petSize: Number(e.target.value) })}
              onPointerUp={(e) => save({ petSize: Number(e.currentTarget.value) }, true)}
              className="w-full accent-[#a086ff]"
            />
            <p className="mt-1 text-[11px] text-[#837b96]">Лягушка будет больше или миниатюрнее</p>
          </div>
        </div>

        <div className="mt-7 flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
          <div>
            <p className="text-sm font-medium text-[#f5f2fb]">Отключить анимации интерфейса</p>
            <p className="text-[11px] text-[#837b96]">Всё движение на сайте встанет — для слабых устройств и спокойствия</p>
          </div>
          <Switch
            label="Отключить анимации"
            on={profile.animationsOff}
            onToggle={() => {
              const animationsOff = !profile.animationsOff;
              applyInstant({ animationsOff });
              save({ animationsOff }, true);
            }}
          />
        </div>

        <div className="mt-9 border-t border-white/[0.06] pt-7">
          <p className="label mb-5 block">Интерфейс</p>
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <p className="label mb-2.5 block">Вид карточек</p>
              <div className="flex flex-wrap gap-2">
                {CARD_STYLES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => { applyInstant({ cardStyle: c.id }); save({ cardStyle: c.id }, true); }}
                    className={`rounded-full border px-4 py-2 text-xs transition-all ${
                      profile.cardStyle === c.id ? "border-white/40 bg-white/[0.07] text-white" : "border-white/10 text-[#958ea5] hover:text-white"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="label mb-2.5 block">Скругление углов</p>
              <div className="flex flex-wrap gap-2">
                {UI_RADII.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => { applyInstant({ uiRadius: r.id }); save({ uiRadius: r.id }, true); }}
                    className={`rounded-full border px-4 py-2 text-xs transition-all ${
                      profile.uiRadius === r.id ? "border-white/40 bg-white/[0.07] text-white" : "border-white/10 text-[#958ea5] hover:text-white"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-7 grid gap-6 md:grid-cols-2">
            <div>
              <p className="label mb-2.5 block">Свои цвета темы</p>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-[11px] text-[#958ea5]">
                  <input
                    type="color"
                    aria-label="Основной акцентный цвет"
                    value={profile.accent1 || "#a086ff"}
                    onChange={(e) => { applyInstant({ accent1: e.target.value }); applyAppearance(profile.theme, e.target.value, profile.accent2); }}
                    onBlur={(e) => save({ accent1: e.target.value }, true)}
                    className="h-10 w-14 cursor-pointer rounded-lg border border-white/15 bg-white/[0.03] p-1"
                  />
                  Акцент 1
                </label>
                <label className="flex items-center gap-2 text-[11px] text-[#958ea5]">
                  <input
                    type="color"
                    aria-label="Второй акцентный цвет"
                    value={profile.accent2 || "#c1aaff"}
                    onChange={(e) => { applyInstant({ accent2: e.target.value }); applyAppearance(profile.theme, profile.accent1, e.target.value); }}
                    onBlur={(e) => save({ accent2: e.target.value }, true)}
                    className="h-10 w-14 cursor-pointer rounded-lg border border-white/15 bg-white/[0.03] p-1"
                  />
                  Акцент 2
                </label>
                {(profile.accent1 || profile.accent2) && (
                  <button
                    type="button"
                    onClick={() => { applyInstant({ accent1: "", accent2: "" }); applyAppearance(profile.theme); save({ accent1: "", accent2: "" }, true); }}
                    className="rounded-full border border-white/10 px-3 py-1.5 text-[11px] text-[#958ea5] transition-all hover:text-white"
                  >
                    Цвета пресета
                  </button>
                )}
              </div>
              <p className="mt-2 text-[11px] text-[#837b96]">Два цвета заменяют пресет темы выше — градиенты кнопок и вкладок ваши</p>
            </div>
            <div>
              <p className="label mb-2.5 block">Фоновая картинка сайта</p>
              <div className="flex flex-wrap gap-2.5">
                {BG_PRESETS.filter((b) => b.id !== "none").map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => { applyInstant({ bgPreset: b.id }); save({ bgPreset: b.id }, true); }}
                    className={`group relative overflow-hidden rounded-xl border-2 transition-all ${
                      profile.bgPreset === b.id && !profile.bgUrl ? "border-white/70 shadow-[0_10px_24px_-10px_var(--acc1)]" : "border-white/10 hover:border-white/35"
                    }`}
                  >
                    {b.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={b.url} alt="" className="h-14 w-24 object-cover transition-transform duration-300 group-hover:scale-110" loading="lazy" />
                    ) : (
                      <div aria-hidden className="h-14 w-24 transition-transform duration-300 group-hover:scale-110" style={{ background: BG_CSS_THUMBS[b.id] }} />
                    )}
                    <span className="absolute inset-x-0 bottom-0 bg-[#0c0b10]/70 py-1 text-center text-[10px] font-semibold text-white backdrop-blur-sm">{b.label}</span>
                  </button>
                ))}
                {(profile.bgPreset !== "none" || profile.bgUrl) && (
                  <button
                    type="button"
                    onClick={() => { applyInstant({ bgPreset: "none", bgUrl: null }); save({ bgPreset: "none", bgUrl: null }, true); }}
                    className="flex h-[60px] items-center rounded-xl border border-dashed border-white/20 px-3 text-[11px] text-[#958ea5] transition-all hover:border-white/40 hover:text-white"
                  >
                    Без картинки
                  </button>
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                {profile.bgUrl ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={profile.bgUrl} alt="" className="h-12 w-20 rounded-lg border border-white/15 object-cover" />
                    <label className="btn btn-sand cursor-pointer rounded-full px-4 py-2 text-xs">
                      {busyImage === "bg" ? "Загрузка…" : "Заменить своё фото"}
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => onImage("bg", e.target.files?.[0])} />
                    </label>
                  </>
                ) : (
                  <label className="btn btn-sand cursor-pointer rounded-full px-4 py-2 text-xs">
                    {busyImage === "bg" ? "Загрузка…" : "Загрузить своё фото"}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => onImage("bg", e.target.files?.[0])} />
                  </label>
                )}
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label mb-1.5 block" htmlFor="bg-dim">Затемнение · {profile.bgDim}%</label>
                  <input
                    id="bg-dim"
                    type="range"
                    min={40}
                    max={97}
                    step={1}
                    value={profile.bgDim}
                    onChange={(e) => applyInstant({ bgDim: Number(e.target.value) })}
                    onPointerUp={(e) => save({ bgDim: Number(e.currentTarget.value) }, true)}
                    className="w-full accent-[#a086ff]"
                  />
                </div>
                <div>
                  <label className="label mb-1.5 block" htmlFor="bg-blur">Размытие · {profile.bgBlur}px</label>
                  <input
                    id="bg-blur"
                    type="range"
                    min={0}
                    max={12}
                    step={1}
                    value={profile.bgBlur}
                    onChange={(e) => applyInstant({ bgBlur: Number(e.target.value) })}
                    onPointerUp={(e) => save({ bgBlur: Number(e.currentTarget.value) }, true)}
                    className="w-full accent-[#a086ff]"
                  />
                </div>
              </div>
              <p className="mt-2 text-[11px] text-[#837b96]">Картинка или пресет перекрывает выбор «Фон сайта» выше. Своё фото в приоритете над пресетом</p>
            </div>
          </div>

          <div className="mt-7 flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
            <div>
              <p className="text-sm font-medium text-[#f5f2fb]">Кольцо за курсором</p>
              <p className="text-[11px] text-[#837b96]">Акцентное кольцо послушно следует за мышкой — работает и без свечения выше</p>
            </div>
            <Switch
              label="Кольцо за курсором"
              on={profile.cursorRing}
              onToggle={() => {
                const cursorRing = !profile.cursorRing;
                applyInstant({ cursorRing });
                save({ cursorRing }, true);
              }}
            />
          </div>
        </div>
        <div className="mt-5 flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
          <div>
            <p className="text-sm font-medium text-[#f5f2fb]">Блёстки за курсором</p>
            <p className="text-[11px] text-[#837b96]">✨⭐💫 рассыпаются из-под мышки, когда вы её двигаете</p>
          </div>
          <Switch
            label="Блёстки за курсором"
            on={profile.cursorSparkles}
            onToggle={() => {
              const cursorSparkles = !profile.cursorSparkles;
              applyInstant({ cursorSparkles });
              save({ cursorSparkles }, true);
            }}
          />
        </div>
        <div>
        </div>
      </section>

      <div className="mt-10">
        <p className="label mb-5 block">Безопасность</p>
        {secError && <p className="mb-3 text-xs text-[#e9a4af]">{secError}</p>}
        {secOk && <p className="mb-3 text-xs text-emerald-300">{secOk}</p>}
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <p className="label mb-2.5 block">Имя пользователя</p>
            <input
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              className="field w-full px-4 py-3 text-sm"
              placeholder="Ник"
            />
            <p className="mt-2 text-[11px] text-[#958ea5]">
              {usernameChangesLeft !== null
                ? `Осталось смен имени: ${usernameChangesLeft} из 3`
                : "Имя можно менять максимум 3 раза"}
            </p>
            <button
              type="button"
              onClick={changeUsername}
              disabled={secBusy || usernameChangesLeft === 0}
              className="btn btn-ghost mt-3 rounded-full px-5 py-2.5 text-xs disabled:opacity-40"
            >
              Сменить имя
            </button>
          </div>
          <div>
            <p className="label mb-2.5 block">Смена пароля</p>
            <div className="flex flex-col gap-2">
              <input
                type="password"
                value={pwCurrent}
                onChange={(e) => setPwCurrent(e.target.value)}
                placeholder="Текущий пароль"
                className="field w-full px-4 py-3 text-sm"
                autoComplete="current-password"
              />
              <input
                type="password"
                value={pwNew}
                onChange={(e) => setPwNew(e.target.value)}
                placeholder="Новый пароль"
                className="field w-full px-4 py-3 text-sm"
                autoComplete="new-password"
              />
              <input
                type="password"
                value={pwConfirm}
                onChange={(e) => setPwConfirm(e.target.value)}
                placeholder="Повторите новый пароль"
                className="field w-full px-4 py-3 text-sm"
                autoComplete="new-password"
              />
            </div>
            <button
              type="button"
              onClick={changePassword}
              disabled={secBusy}
              className="btn btn-ghost mt-3 rounded-full px-5 py-2.5 text-xs disabled:opacity-40"
            >
              Сменить пароль
            </button>
          </div>
        </div>
      </div>

      {/* ─── Save bar ─── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#a9d8c0]">{status}</p>
        <button
          type="button"
          disabled={saving}
          onClick={() =>
            save({
              bio: profile.bio,
              bioColor: profile.bioColor,
              nickColor: profile.nickColor,
              socialLink: profile.socialLink,
              tgLink: profile.tgLink,
              youtubeLink: profile.youtubeLink,
              discordLink: profile.discordLink,
              vkLink: profile.vkLink,
              avatarFrame: profile.avatarFrame,
              style: profile.style,
              theme: profile.theme,
              weather: profile.weather,
              petEnabled: profile.petEnabled,
              statusText: profile.statusText,
              bannerDim: profile.bannerDim,
              nickGlow: profile.nickGlow,
              weatherIntensity: profile.weatherIntensity,
              petSize: profile.petSize,
              animationsOff: profile.animationsOff,
              siteBg: profile.siteBg,
              petSkin: profile.petSkin,
              nickStyle: profile.nickStyle,
              cursorGlow: profile.cursorGlow,
              fontStyle: profile.fontStyle,
              accent1: profile.accent1,
              accent2: profile.accent2,
              bgUrl: profile.bgUrl,
              cardStyle: profile.cardStyle,
              uiRadius: profile.uiRadius,
              cursorRing: profile.cursorRing,
              avatarShape: profile.avatarShape,
              bannerFx: profile.bannerFx,
              profileTint: profile.profileTint,
              showOnline: profile.showOnline,
              hideBadges: profile.hideBadges,
              petActive: profile.petActive,
              glowIntensity: profile.glowIntensity,
              wallOpen: profile.wallOpen,
              showStats: profile.showStats,
              bgPreset: profile.bgPreset,
              bgDim: profile.bgDim,
              bgBlur: profile.bgBlur,
              bannerPos: profile.bannerPos,
              bioAlign: profile.bioAlign,
              avatarSize: profile.avatarSize,
              petSpecies: profile.petSpecies,
              cursorSparkles: profile.cursorSparkles,
              bannerBlur: profile.bannerBlur,
            })
          }
          className="btn btn-primary rounded-full px-8 py-3 text-xs tracking-[0.12em]"
        >
          {saving ? "Сохранение…" : "Сохранить профиль"}
        </button>
      </div>
    </div>
  );
}
