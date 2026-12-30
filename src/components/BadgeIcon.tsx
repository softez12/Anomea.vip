"use client";

/**
 * Hexagon badge chip (like the reference screenshot): colored gem with an
 * emoji in the middle and a hover tooltip with the badge name/description.
 * Tooltips only on md/lg sizes (xs ones live in scrollable chat areas where
 * they'd be clipped) and never via the native `title` attribute, which
 * renders an ugly second tooltip in the browser corner.
 */

export interface BadgeLike {
  id: string;
  emoji: string;
  title: string;
  description?: string;
  color: string;
  grantedAt?: string | null;
}

const SIZES = {
  xs: "h-6 w-6 text-[11px]",
  sm: "h-9 w-9 text-base",
  md: "h-12 w-12 text-[22px]",
  lg: "h-16 w-16 text-3xl",
} as const;

interface Props {
  badge: BadgeLike;
  earned?: boolean;
  size?: keyof typeof SIZES;
}

export default function BadgeIcon({ badge, earned = true, size = "md" }: Props) {
  const showTip = size === "md" || size === "lg";
  const hex = earned
    ? `linear-gradient(145deg, color-mix(in srgb, ${badge.color} 72%, white) 0%, ${badge.color} 55%, color-mix(in srgb, ${badge.color} 68%, black) 100%)`
    : "linear-gradient(145deg, rgba(255,255,255,0.09), rgba(255,255,255,0.03))";
  return (
    <span className="group/badge relative inline-flex shrink-0">
      <span
        aria-hidden
        className={`badge-hex flex items-center justify-center ${SIZES[size]} ${earned ? "" : "opacity-45 saturate-0"}`}
        style={{ background: hex, filter: earned ? `drop-shadow(0 6px 14px color-mix(in srgb, ${badge.color} 45%, transparent))` : undefined }}
      >
        <span className="translate-y-[1px] leading-none" style={{ filter: earned ? "drop-shadow(0 1px 2px rgba(0,0,0,0.45))" : undefined }}>
          {badge.emoji}
        </span>
      </span>
      {showTip && (
        <span className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2.5 w-48 max-w-[78vw] -translate-x-1/2 rounded-2xl border border-white/10 bg-[#17141f]/95 p-3 text-left opacity-0 shadow-2xl backdrop-blur-sm transition-all duration-200 group-hover/badge:-translate-y-0.5 group-hover/badge:opacity-100">
          <span className="block text-xs font-semibold" style={{ color: earned ? badge.color : "#958ea5" }}>
            {badge.title}
          </span>
          {badge.description && <span className="mt-1 block text-[11px] leading-relaxed text-[#b9b1c9]">{badge.description}</span>}
          <span className="mt-1.5 block text-[10px] text-[#837b96]">
            {earned ? (badge.grantedAt ? `Получен ${new Date(badge.grantedAt).toLocaleDateString("ru-RU")}` : "Получен") : "Ещё не получен"}
          </span>
        </span>
      )}
    </span>
  );
}
