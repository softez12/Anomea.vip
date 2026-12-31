/**
 * Site appearance presets shared by the cabinet, public profiles and the
 * settings editor. Pure data + a tiny DOM helper, safe on server and client.
 */

export interface ThemePreset {
  id: string;
  label: string;
  acc1: string;
  acc2: string;
  /** Decorative scene rendered by ThemeScene (summer/winter/...). */
  scene?: string;
  icon?: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  { id: "violet", label: "Фиолет", acc1: "#a086ff", acc2: "#c1aaff" },
  { id: "emerald", label: "Изумруд", acc1: "#34d399", acc2: "#6ee7b7" },
  { id: "summer", label: "Лето", acc1: "#f59e0b", acc2: "#fb923c", scene: "summer", icon: "☀️" },
  { id: "winter", label: "Зима", acc1: "#38bdf8", acc2: "#7dd3fc", scene: "winter", icon: "❄️" },
  { id: "rose", label: "Роза", acc1: "#fb7185", acc2: "#fda4af" },
  { id: "ocean", label: "Океан", acc1: "#22d3ee", acc2: "#67e8f9" },
  { id: "sunset", label: "Закат", acc1: "#fb923c", acc2: "#f472b6" },
  { id: "toxic", label: "Токсик", acc1: "#a3e635", acc2: "#34d399" },
  { id: "mono", label: "Моно", acc1: "#e5e7eb", acc2: "#9ca3af" },
  { id: "crimson", label: "Багрец", acc1: "#ef4444", acc2: "#f97316" },
  { id: "aurora", label: "Аврора", acc1: "#2dd4bf", acc2: "#a78bfa" },
  { id: "sakura", label: "Сакура", acc1: "#f472b6", acc2: "#fbcfe8" },
  { id: "ice", label: "Лёд", acc1: "#67e8f9", acc2: "#e0f2fe" },
  { id: "lavender", label: "Лаванда", acc1: "#a78bfa", acc2: "#e879f9" },
  { id: "candy", label: "Сахарная вата", acc1: "#f472b6", acc2: "#93c5fd" },
  { id: "sky", label: "Небо", acc1: "#38bdf8", acc2: "#818cf8" },
  { id: "gold", label: "Золото", acc1: "#facc15", acc2: "#f59e0b" },
  { id: "coral", label: "Коралл", acc1: "#fb7185", acc2: "#fb923c" },
  { id: "midnight", label: "Полночь", acc1: "#818cf8", acc2: "#c084fc" },
  { id: "mint", label: "Мята", acc1: "#5eead4", acc2: "#6ee7b7" },
  { id: "neon", label: "Неон", acc1: "#e879f9", acc2: "#22d3ee" },
  { id: "autumn", label: "Осень", acc1: "#f97316", acc2: "#eab308", scene: "autumn", icon: "🍂" },
  { id: "spring", label: "Весна", acc1: "#86efac", acc2: "#f9a8d4", scene: "spring", icon: "🌸" },
  { id: "beach", label: "Пляж", acc1: "#38bdf8", acc2: "#fde68a", scene: "beach", icon: "🏖️" },
  { id: "night", label: "Ночь", acc1: "#818cf8", acc2: "#cbd5e1", scene: "night", icon: "🌙" },
  { id: "halloween", label: "Хэллоуин", acc1: "#f97316", acc2: "#a855f7", scene: "halloween", icon: "🎃" },
];

export const THEME_IDS = THEME_PRESETS.map((t) => t.id);

export function themeById(id: string): ThemePreset {
  return THEME_PRESETS.find((t) => t.id === id) || THEME_PRESETS[0];
}

/** Apply the accent pair to the document (buttons, active tabs follow).
 *  A custom pair (both non-empty) overrides the theme preset. */
export function applyAppearance(themeId: string, custom1?: string, custom2?: string): void {
  if (typeof document === "undefined") return;
  const t = themeById(themeId);
  const root = document.documentElement.style;
  root.setProperty("--acc1", custom1 && custom2 ? custom1 : t.acc1);
  root.setProperty("--acc2", custom1 && custom2 ? custom2 : t.acc2);
}

export interface ProfileStyle {
  id: string;
  label: string;
  /** Gradient used for the profile banner area when no banner image is set. */
  gradient: string;
}

export const PROFILE_STYLES: ProfileStyle[] = [
  {
    id: "default",
    label: "Стандарт",
    gradient: "linear-gradient(115deg, #14121c 0%, #2e2450 55%, #14121c 100%)",
  },
  {
    id: "summer",
    label: "Лето",
    gradient: "linear-gradient(115deg, #7c2d12 0%, #ea580c 48%, #fbbf24 100%)",
  },
  {
    id: "winter",
    label: "Зима",
    gradient: "linear-gradient(115deg, #082f49 0%, #0284c7 52%, #7dd3fc 100%)",
  },
  {
    id: "autumn",
    label: "Осень",
    gradient: "linear-gradient(115deg, #3b0a0a 0%, #9a3412 50%, #b45309 100%)",
  },
  {
    id: "midnight",
    label: "Полночь",
    gradient: "linear-gradient(115deg, #020617 0%, #1e1b4b 48%, #0f172a 100%)",
  },
  {
    id: "candy",
    label: "Конфета",
    gradient: "linear-gradient(115deg, #831843 0%, #db2777 48%, #f9a8d4 100%)",
  },
  {
    id: "forest",
    label: "Лес",
    gradient: "linear-gradient(115deg, #052e16 0%, #15803d 52%, #86efac 100%)",
  },
  {
    id: "gold",
    label: "Золото",
    gradient: "linear-gradient(115deg, #1c1005 0%, #92400e 48%, #fbbf24 100%)",
  },
];

export const PROFILE_STYLE_IDS = PROFILE_STYLES.map((s) => s.id);

export function styleGradient(id: string): string {
  return (PROFILE_STYLES.find((s) => s.id === id) || PROFILE_STYLES[0]).gradient;
}

export const WEATHERS = ["none", "snow", "rain", "stars", "petals", "leaves", "bubbles", "hearts"] as const;
export type Weather = (typeof WEATHERS)[number];

/** Page background flavours (see html[data-bg] rules in globals.css). */
export const SITE_BGS = [
  { id: "glow", label: "Свечение" },
  { id: "grid", label: "Сетка" },
  { id: "stars", label: "Звёзды" },
  { id: "plain", label: "Чистый" },
] as const;
export const SITE_BG_IDS = SITE_BGS.map((b) => b.id);

/** Pet skins = CSS filters over the frog photo. */
export const PET_SKINS = [
  { id: "classic", label: "Классика", filter: "none" },
  { id: "neon", label: "Неон", filter: "hue-rotate(95deg) saturate(1.7)" },
  { id: "sunset", label: "Закат", filter: "sepia(0.45) hue-rotate(-28deg) saturate(1.45)" },
  { id: "mono", label: "Монохром", filter: "grayscale(1) contrast(1.12)" },
  { id: "candy", label: "Конфета", filter: "hue-rotate(205deg) saturate(1.5)" },
] as const;
export const PET_SKIN_IDS = PET_SKINS.map((s) => s.id);
export function petSkinFilter(id: string): string {
  return (PET_SKINS.find((s) => s.id === id) || PET_SKINS[0]).filter;
}

/** Nick decorations shown in profile/chat/wall. */
export const NICK_STYLES = [
  { id: "default", label: "Обычный" },
  { id: "italic", label: "Курсив" },
  { id: "upper", label: "Заглавные" },
  { id: "under", label: "Подчёркнутый" },
  { id: "bold", label: "Жирный" },
] as const;
export const NICK_STYLE_IDS = NICK_STYLES.map((s) => s.id);

/** Heading font flavour. */
export const FONT_STYLES = [
  { id: "unbounded", label: "Unbounded" },
  { id: "clean", label: "Чистый" },
  { id: "mono", label: "Моноширинный" },
  { id: "round", label: "Круглый" },
  { id: "serif", label: "Антиква" },
] as const;
export const FONT_STYLE_IDS = FONT_STYLES.map((f) => f.id);

/** Card surface flavours (html[data-cards] in globals.css). */
export const CARD_STYLES = [
  { id: "default", label: "Стандарт" },
  { id: "glass", label: "Стекло" },
  { id: "flat", label: "Плоский" },
  { id: "glow", label: "Свечение" },
] as const;
export const CARD_STYLE_IDS = CARD_STYLES.map((c) => c.id);

/** Corner radius flavour (html[data-radius]). */
export const UI_RADII = [
  { id: "default", label: "Средние" },
  { id: "sharp", label: "Острые" },
  { id: "round", label: "Круглые" },
] as const;
export const UI_RADIUS_IDS = UI_RADII.map((r) => r.id);

/** Avatar shape (clip-path / radius in Avatar.tsx). */
export const AVATAR_SHAPES = [
  { id: "round", label: "Круглая" },
  { id: "square", label: "Квадрат" },
  { id: "hex", label: "Шестиугольник" },
] as const;
export const AVATAR_SHAPE_IDS = AVATAR_SHAPES.map((a) => a.id);

/** Animated overlay over the profile banner. */
export const BANNER_FXS = [
  { id: "none", label: "Нет эффекта" },
  { id: "shine", label: "Блик" },
  { id: "pulse", label: "Пульс" },
] as const;
export const BANNER_FX_IDS = BANNER_FXS.map((b) => b.id);

/** Built-in background photo presets (public/bg/*.jpg). */
export const BG_PRESETS = [
  { id: "none", label: "Нет", url: "" },
  { id: "nebula", label: "Туманность", url: "/bg/nebula.jpg" },
  { id: "sunset", label: "Закат", url: "/bg/sunset.jpg" },
  { id: "ocean", label: "Глубина", url: "/bg/ocean.jpg" },
  { id: "city", label: "Неон-город", url: "/bg/city.jpg" },
  { id: "aurora", label: "Аврора", url: "" },
  { id: "waves", label: "Волны", url: "" },
] as const;
export const BG_PRESET_IDS = BG_PRESETS.map((b) => b.id);
export function bgPresetUrl(id: string): string {
  return (BG_PRESETS.find((b) => b.id === id) || BG_PRESETS[0]).url;
}

/** Banner image vertical position. */
export const BANNER_POSITIONS = [
  { id: "top", label: "Сверху" },
  { id: "center", label: "Центр" },
  { id: "bottom", label: "Снизу" },
] as const;
export const BANNER_POSITION_IDS = BANNER_POSITIONS.map((b) => b.id);

/** Bio text alignment on the public profile. */
export const BIO_ALIGNS = [
  { id: "left", label: "Слева" },
  { id: "center", label: "По центру" },
] as const;
export const BIO_ALIGN_IDS = BIO_ALIGNS.map((b) => b.id);

/** Pet species: the frog photo or an emoji companion. */
export const PET_SPECIES = [
  { id: "frog", label: "Лягушка", emoji: "", image: "/features/pet.jpg" },
  { id: "cat", label: "Кот", emoji: "🐱", image: "" },
  { id: "dog", label: "Пёс", emoji: "🐶", image: "" },
  { id: "fox", label: "Лис", emoji: "🦊", image: "" },
  { id: "panda", label: "Панда", emoji: "🐼", image: "" },
  { id: "owl", label: "Сова", emoji: "🦉", image: "" },
  { id: "axolotl", label: "Аксолотль", emoji: "", image: "/pets/axolotl.png" },
  { id: "catphoto", label: "Полосатик", emoji: "", image: "/pets/cat.jpg" },
] as const;
export const PET_SPECIES_IDS = PET_SPECIES.map((x) => x.id);
export function petSpeciesEmoji(id: string): string {
  return (PET_SPECIES.find((x) => x.id === id) || PET_SPECIES[0]).emoji;
}
export function petSpeciesImage(id: string): string {
  return (PET_SPECIES.find((x) => x.id === id) || PET_SPECIES[0]).image;
}

/** Site-wide preferences applied by the cabinet shell. */
export interface SitePrefs {
  theme: string;
  weather: Weather;
  petEnabled: boolean;
  weatherIntensity: number;
  petSize: number;
  animationsOff: boolean;
  siteBg: string;
  petSkin: string;
  cursorGlow: boolean;
  fontStyle: string;
  accent1: string;
  accent2: string;
  bgUrl: string | null;
  cardStyle: string;
  uiRadius: string;
  cursorRing: boolean;
  petActive: boolean;
  glowIntensity: number;
  bgPreset: string;
  bgDim: number;
  bgBlur: number;
  petSpecies: string;
  cursorSparkles: boolean;
}

export const DEFAULT_SITE_PREFS: SitePrefs = {
  theme: "violet",
  weather: "none",
  petEnabled: false,
  weatherIntensity: 100,
  petSize: 56,
  animationsOff: false,
  siteBg: "glow",
  petSkin: "classic",
  cursorGlow: false,
  fontStyle: "unbounded",
  accent1: "",
  accent2: "",
  bgUrl: null,
  cardStyle: "default",
  uiRadius: "default",
  cursorRing: false,
  petActive: true,
  glowIntensity: 100,
  bgPreset: "none",
  bgDim: 68,
  bgBlur: 0,
  petSpecies: "frog",
  cursorSparkles: false,
};
