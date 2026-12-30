"use client";

interface Props {
  username: string;
  avatarUrl?: string | null;
  nickColor?: string;
  className?: string;
}

/** Round avatar: uploaded photo if set, otherwise a colored initial tile. */
export default function Avatar({ username, avatarUrl, nickColor, className = "h-10 w-10 text-sm" }: Props) {
  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={username}
        width={96}
        height={96}
        loading="lazy"
        decoding="async"
        className={`shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }
  const color = nickColor || "#d9ccff";
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full border font-semibold ${className}`}
      style={{
        color,
        borderColor: `color-mix(in srgb, ${color} 45%, transparent)`,
        background: `color-mix(in srgb, ${color} 16%, #14121c)`,
      }}
    >
      {(username || "?").charAt(0).toUpperCase()}
    </span>
  );
}
