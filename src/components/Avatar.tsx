"use client";

interface Props {
  username: string;
  avatarUrl?: string | null;
  nickColor?: string;
  /** none | gradient | gold | neon | rainbow | ice | fire | crystal | ocean | galaxy | mint | rose */
  frame?: string;
  /** round | square | hex */
  shape?: string;
  /** green online dot (when the owner allows showing presence) */
  online?: boolean;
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
  ocean: "linear-gradient(135deg, #0ea5e9, #14b8a6 55%, #2dd4bf)",
  galaxy: "conic-gradient(from 200deg, #312e81, #7c3aed, #db2777, #312e81)",
  mint: "linear-gradient(135deg, #6ee7b7, #a7f3d0 55%, #34d399)",
  rose: "linear-gradient(135deg, #fb7185, #fda4af 50%, #f9a8d4)",
};

const HEX_CLIP = "polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)";

/** Round/square/hex avatar: uploaded photo or colored initial, optional frame + online dot. */
export default function Avatar({ username, avatarUrl, nickColor, frame = "none", shape = "round", online = false, className = "h-10 w-10 text-sm" }: Props) {
  const color = nickColor || "#d9ccff";
  const frameBg = FRAME_BG[frame];
  const isHex = shape === "hex";
  const isSquare = shape === "square";
  const shapeRadius = isSquare ? "26%" : "9999px";
  const inner = avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={avatarUrl} alt={username} width={96} height={96} loading="lazy" decoding="async" className="h-full w-full object-cover" />
  ) : (
    <span
      aria-hidden
      className="flex h-full w-full items-center justify-center font-semibold"
      style={{
        color,
        background: `color-mix(in srgb, ${color} 16%, #14121c)`,
      }}
    >
      {(username || "?").charAt(0).toUpperCase()}
    </span>
  );

  const body = !frameBg ? (
    <span
      className={`inline-flex shrink-0 overflow-hidden ${isHex || isSquare ? "" : "rounded-full border"} ${className}`}
      style={{
        borderColor: `color-mix(in srgb, ${color} 35%, transparent)`,
        borderRadius: isHex ? undefined : shapeRadius,
        clipPath: isHex ? HEX_CLIP : undefined,
      }}
    >
      <span className="h-full w-full text-inherit">{inner}</span>
    </span>
  ) : (
    <span
      className={`inline-flex shrink-0 ${className}`}
      style={{
        background: frameBg,
        padding: 3,
        borderRadius: isHex ? undefined : shapeRadius,
        clipPath: isHex ? HEX_CLIP : undefined,
        boxShadow: isHex ? undefined : `0 6px 18px -8px ${frame === "gold" ? "#f59e0b" : frame === "fire" ? "#f97316" : frame === "ice" ? "#38bdf8" : "#a086ff"}`,
      }}
    >
      <span
        className="flex h-full w-full overflow-hidden bg-[#14121c] p-[2px]"
        style={{ borderRadius: isHex ? undefined : shapeRadius, clipPath: isHex ? HEX_CLIP : undefined }}
      >
        {inner}
      </span>
    </span>
  );

  if (!online) return body;
  return (
    <span className="relative inline-flex shrink-0">
      {body}
      <span
        aria-hidden
        className="absolute -bottom-0.5 -right-0.5 z-10 box-content h-[24%] w-[24%] min-h-[8px] min-w-[8px] rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] ring-2 ring-[#0c0b10]"
      />
    </span>
  );
}
