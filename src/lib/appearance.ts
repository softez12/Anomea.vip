/**
 * Site appearance presets shared by the cabinet, public profiles and the
 * settings editor. Pure data + a tiny DOM helper, safe on server and client.
 */

export interface ThemePreset {
  id: string;
  label: string;
  acc1: string;
  acc2: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  { id: "violet", label: "Фиолет", acc1: "#a086ff", acc2: "#c1aaff" },
  { id: "emerald", label: "Изумруд", acc1: "#34d399", acc2: "#6ee7b7" },
  { id: "summer", label: "Лето", acc1: "#f59e0b", acc2: "#fb923c" },
  { id: "winter", label: "Зима", acc1: "#38bdf8", acc2: "#7dd3fc" },
  { id: "rose", label: "Роза", acc1: "#fb7185", acc2: "#fda4af" },
  { id: "ocean", label: "Океан", acc1: "#22d3ee", acc2: "#67e8f9" },
];

export const THEME_IDS = THEME_PRESETS.map((t) => t.id);

export function themeById(id: string): ThemePreset {
  return THEME_PRESETS.find((t) => t.id === id) || THEME_PRESETS[0];
}

/** Apply the accent pair to the document (buttons, active tabs follow). */
export function applyAppearance(themeId: string): void {
  if (typeof document === "undefined") return;
  const t = themeById(themeId);
  const root = document.documentElement.style;
  root.setProperty("--acc1", t.acc1);
  root.setProperty("--acc2", t.acc2);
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
];

export const PROFILE_STYLE_IDS = PROFILE_STYLES.map((s) => s.id);

export function styleGradient(id: string): string {
  return (PROFILE_STYLES.find((s) => s.id === id) || PROFILE_STYLES[0]).gradient;
}

export const WEATHERS = ["none", "snow", "rain"] as const;
export type Weather = (typeof WEATHERS)[number];

/** Site-wide preferences applied by the cabinet shell. */
export interface SitePrefs {
  theme: string;
  weather: Weather;
  petEnabled: boolean;
  weatherIntensity: number;
  petSize: number;
  animationsOff: boolean;
}

export const DEFAULT_SITE_PREFS: SitePrefs = {
  theme: "violet",
  weather: "none",
  petEnabled: false,
  weatherIntensity: 100,
  petSize: 56,
  animationsOff: false,
};
