"use client";

/**
 * Social link chips for profiles: Telegram, YouTube, Discord, VK.
 * Values may be full URLs or bare handles (@nick, vk id, channel name);
 * `hrefFor` builds a usable link either way.
 */

export type SocialId = "tg" | "youtube" | "discord" | "vk";

export const SOCIALS: { id: SocialId; label: string; placeholder: string }[] = [
  { id: "tg", label: "Telegram", placeholder: "@username или t.me/…" },
  { id: "youtube", label: "YouTube", placeholder: "@канал или youtube.com/@…" },
  { id: "discord", label: "Discord", placeholder: "ник или discord.gg/…" },
  { id: "vk", label: "ВКонтакте", placeholder: "id страницы или vk.com/…" },
];

export function hrefFor(id: SocialId, value: string): string {
  const v = value.trim();
  if (/^https?:\/\//i.test(v)) return v;
  // Bare domain handle like "discord.gg/anomea" or "t.me/foo" — just add https://
  if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(v) && !v.startsWith("@")) return `https://${v}`;
  const clean = v.replace(/^@/, "");
  switch (id) {
    case "tg":
      return `https://t.me/${clean}`;
    case "youtube":
      return `https://youtube.com/@${clean.replace(/^\@/, "")}`;
    case "vk":
      return `https://vk.com/${clean}`;
    case "discord":
      return `https://discord.gg/${clean}`;
  }
}

const PATHS: Record<SocialId, React.ReactNode> = {
  tg: (
    <>
      <path d="m22 2-7 20-4-9-9-4Z" />
      <path d="M22 2 11 13" />
    </>
  ),
  youtube: (
    <>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="m10 9.5 5 2.5-5 2.5z" fill="currentColor" stroke="none" />
    </>
  ),
  discord: (
    <>
      <path d="M8 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3Zm11 0a3 3 0 1 1-3-3 3 3 0 0 1 3 3Z" />
      <path d="M5.5 15.5C6 11 8 7 12 6c4 1 6 5 6.5 9.5" />
      <path d="M8.5 6.2C10 4.7 14 4.7 15.5 6.2" />
    </>
  ),
  vk: (
    <>
      <path d="M4 8.5c.8 4.7 3.6 7.4 8.3 7.5v-3.9c1.6.2 2.7 1.5 3.4 3.9h3.4c-.6-2.6-1.9-4.5-3.2-5.7 1.3-1.1 2.4-3 3-5.3h-3.1c-.5 1.8-1.6 3.6-3.5 4.2V5H9.2v7.6C7.5 12.3 6.3 10.4 5.8 8.5Z" fill="currentColor" stroke="none" />
    </>
  ),
};

export function SocialIcon({ id, size = 16 }: { id: SocialId; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {PATHS[id]}
    </svg>
  );
}

interface Values {
  tgLink?: string;
  youtubeLink?: string;
  discordLink?: string;
  vkLink?: string;
  socialLink?: string;
}

/** Row of chips for every filled social (plus the legacy free-form link). */
export function SocialChips({ values, legacy }: { values: Values; legacy?: string }) {
  const items: { id: SocialId; value: string }[] = [
    { id: "tg", value: values.tgLink || "" },
    { id: "youtube", value: values.youtubeLink || "" },
    { id: "discord", value: values.discordLink || "" },
    { id: "vk", value: values.vkLink || "" },
  ].filter((i) => i.value.trim()) as { id: SocialId; value: string }[];
  if (items.length === 0 && !legacy?.trim()) return null;
  const labels: Record<SocialId, string> = { tg: "Telegram", youtube: "YouTube", discord: "Discord", vk: "VK" };
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((i) => (
        <a
          key={i.id}
          href={hrefFor(i.id, i.value)}
          target="_blank"
          rel="noopener noreferrer"
          title={`${labels[i.id]}: ${i.value}`}
          className="inline-flex max-w-[220px] items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-[#d1c9e0] transition-all duration-300 hover:border-white/25 hover:bg-white/[0.07] hover:text-white"
        >
          <SocialIcon id={i.id} />
          <span className="truncate">{i.value}</span>
        </a>
      ))}
      {legacy?.trim() && (
        <span className="inline-flex max-w-[220px] items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-[#d1c9e0]">
          🔗 <span className="truncate">{legacy}</span>
        </span>
      )}
    </div>
  );
}
