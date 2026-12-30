"use client";

interface Props {
  username: string;
  avatarUrl?: string | null;
  nickColor?: string;
  /** none | gradient | gold | neon | rainbow | ice | fire | crystal */
  frame?: string;
  className?: string;
}

const FRAME_BG: Record<string, string> = {
  gradient: "linear-gradient(135deg, #a086ff, #c1aaff 55%, #7dd3fc)",
  gold: "linear-gradient(135deg, #f59e0b, #fde68a 50%, #b45309)",
  neon: "linear-gradient(135deg, #22d3ee, #a086ff 60%, #f472b6)",
  rainbow: "conic-gradient(from 40deg, #f87171, #fbbf24, #34d399, #38bdf8, #a78bfa, #f87171)",
  ice: "linear-gradient(135deg, #a5f3fc, #38bdf8 55%, #e0f2fe)",
  fire: "linear-gradient(135deg, #ef4444, #f97316 50%, #fbbf24)",
  crystal: "linear-gradient(135deg, #c4b5fd, #818cf8 40%, #67e8f9 75%, #f0abfc)",
};

/** Round avatar: uploaded photo or colored initial, with an optional frame. */
export default function Avatar({ username, avatarUrl, nickColor, frame = "none", className = "h-10 w-10 text-sm" }: Props) {
  const color = nickColor || "#d9ccff";
  const frameBg = FRAME_BG[frame];
  const inner = avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={avatarUrl} alt={username} width={96} height={96} loading="lazy" decoding="async" className="h-full w-full rounded-full object-cover" />
  ) : (
    <span
      aria-hidden
      className="flex h-full w-full items-center justify-center rounded-full font-semibold"
      style={{
        color,
        background: `color-mix(in srgb, ${color} 16%, #14121c)`,
      }}
    >
      {(username || "?").charAt(0).toUpperCase()}
    </span>
  );

  if (!frameBg) {
    return (
      <span className={`inline-flex shrink-0 rounded-full border ${className}`} style={{ borderColor: `color-mix(in srgb, ${color} 35%, transparent)`, padding: 0 }}>
        <span className="h-full w-full text-inherit">{inner}</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex shrink-0 rounded-full ${className}`}
      style={{ background: frameBg, padding: 3, boxShadow: `0 6px 18px -8px ${frame === "gold" ? "#f59e0b" : frame === "fire" ? "#f97316" : frame === "ice" ? "#38bdf8" : "#a086ff"}` }}
    >
      <span className="flex h-full w-full rounded-full bg-[#14121c] p-[2px]">{inner}</span>
    </span>
  );
}
