"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Avatar from "./Avatar";
import BadgeIcon from "./BadgeIcon";
import { styleGradient } from "@/lib/appearance";
import type { ProfileData, WallMessage } from "@/lib/profile";
import type { OwnedBadge } from "@/lib/achievements";
import { SocialChips } from "./SocialLinks";

export interface PublicProfileData {
  user: { id: string; uid?: number | null; username: string; createdAt: string; isOwner: boolean };
  roles: string[];
  profile: ProfileData;
  badges: OwnedBadge[];
  isMe: boolean;
  wall: WallMessage[];
}

const ROLE_LABEL: Record<string, string> = {
  owner: "Овнер",
  member: "Участник",
  media: "Медиа",
  beta: "Бета тестер",
};

const fmtDate = (s: string) =>
  new Date(s).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
const fmtTime = (s: string) =>
  new Date(s).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function ProfileView({ data }: { data: PublicProfileData }) {
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const { user, profile, badges, wall } = data;
  const onlineHours = Math.floor((profile.onlineSeconds || 0) / 3600);

  const send = async () => {
    const text = draft.trim();
    setError("");
    if (!text) return;
    setSending(true);
    try {
      const res = await fetch(`/api/profile/${encodeURIComponent(user.username)}/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Не удалось отправить сообщение");
        return;
      }
      setDraft("");
      router.refresh();
    } catch {
      setError("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setSending(false);
    }
  };

  const remove = async (id: string) => {
    try {
      const res = await fetch(`/api/profile/${encodeURIComponent(user.username)}/message`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) router.refresh();
    } catch {
      // refreshed state will show the truth on next load
    }
  };

  const [nowTs] = useState(() => Date.now());
  const onlineNow = Boolean(profile.showOnline && profile.lastSeen && nowTs - new Date(profile.lastSeen).getTime() < 3 * 60 * 1000);

  return (
    <div
      className="min-h-screen"
      style={
        profile.profileTint
          ? { background: `radial-gradient(ellipse 90% 540px at 50% -80px, ${profile.profileTint}33, transparent 70%)` }
          : undefined
      }
    >
      <header className="sticky top-0 z-20 border-b border-[#f5f2fb]/[0.06] bg-[#0c0b10]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <Link href="/dashboard" className="text-sm text-[#958ea5] transition-colors hover:text-white">← В кабинет</Link>
          <span className="text-xs text-[#837b96]">Профиль участника</span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-20 pt-8">
        <div className="card fade-up">
          <div
            className="relative aspect-[21/7] min-h-[160px] w-full overflow-hidden rounded-t-[19px]"
            style={profile.bannerUrl ? undefined : { background: styleGradient(profile.style) }}
          >
            {profile.bannerUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.bannerUrl}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                style={{
                  objectPosition: profile.bannerPos === "top" ? "50% 0%" : profile.bannerPos === "bottom" ? "50% 100%" : "50% 50%",
                  filter: profile.bannerBlur ? `blur(${profile.bannerBlur}px)` : undefined,
                }}
              />
            )}
            <div aria-hidden className="absolute inset-0 bg-black" style={{ opacity: profile.bannerDim / 100 }} />
            {profile.bannerFx !== "none" && <div aria-hidden className={`banner-fx banner-fx-${profile.bannerFx}`} />}
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0c0b10]/80 via-transparent to-transparent" />
          </div>

          <div className="relative px-6 pb-7 md:px-9">
            <div className="-mt-14 mb-4 md:-mt-16">
              <span className="inline-block rounded-full bg-[#14121c] p-1" style={{ width: profile.avatarSize + 8, height: profile.avatarSize + 8 }}>
                <Avatar username={user.username} avatarUrl={profile.avatarUrl} nickColor={profile.nickColor} frame={profile.avatarFrame} shape={profile.avatarShape} online={onlineNow} className="h-full w-full text-4xl" />
              </span>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h1
                    className={`text-3xl font-semibold tracking-[-0.03em] ${
                      profile.nickStyle === "italic" ? "italic" : profile.nickStyle === "upper" ? "uppercase" : profile.nickStyle === "under" ? "underline decoration-2 underline-offset-4" : profile.nickStyle === "bold" ? "font-black" : ""
                    }`}
                    style={{
                      color: profile.nickColor || "#f5f2fb",
                      textShadow: profile.nickGlow && profile.nickColor ? `0 0 22px ${profile.nickColor}` : undefined,
                    }}
                  >
                    {user.username}
                  </h1>
                  {profile.statusText && (
                    <span className="rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 text-xs text-[#d1c9e0]">{profile.statusText}</span>
                  )}
                  {onlineNow && (
                    <span className="flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/[0.08] px-3 py-1 text-xs text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]" />в сети
                    </span>
                  )}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {data.roles.map((r) => (
                    <span key={r} className="rounded-full border border-[#b8a2ff]/25 bg-[#b8a2ff]/[0.06] px-3 py-1 text-[11px] tracking-[0.08em] text-[#d1c9e0]">
                      {ROLE_LABEL[r] || r}
                    </span>
                  ))}
                </div>
              </div>
              {data.isMe && (
                <Link href="/dashboard?section=settings" className="btn btn-sand rounded-full px-5 py-2.5 text-xs tracking-[0.1em]">
                  Редактировать профиль
                </Link>
              )}
            </div>

            {profile.bio ? (
              <p className="mt-5 max-w-2xl whitespace-pre-wrap text-[15px] leading-relaxed" style={{ color: profile.bioColor, textAlign: profile.bioAlign === "center" ? "center" : "left" }}>
                {profile.bio}
              </p>
            ) : (
              <p className="mt-5 text-sm text-[#837b96]">Описание пока не заполнено</p>
            )}

            <div className="mt-4">
              <SocialChips values={profile} legacy={profile.socialLink} />
            </div>

            {profile.showStats && (
              <div className="mt-6 flex flex-wrap gap-2.5 text-xs text-[#958ea5]">
                {typeof user.uid === "number" && (
                  <span
                    title="UID: 0 — владелец, дальше по порядку регистрации"
                    className="rounded-full border border-[#b8a2ff]/25 bg-[#b8a2ff]/[0.08] px-3.5 py-1.5 font-mono tracking-[0.08em] text-[#d1c9e0]"
                  >
                    UID {user.uid}
                  </span>
                )}
                <span className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5">В круге с {fmtDate(user.createdAt)}</span>
                <span className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5">Онлайн: {onlineHours} ч</span>
                <span className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5">Значков: {badges.length}</span>
              </div>
            )}

            {profile.hideBadges ? null : badges.length > 0 ? (
              <div className="mt-7">
                <p className="label mb-3">Достижения</p>
                <div className="flex flex-wrap gap-3">
                  {badges.map((b) => (
                    <BadgeIcon key={b.id} badge={b} size="lg" />
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-7 text-xs text-[#837b96]">Значков пока нет — задания и ачивки живут на форуме.</p>
            )}
          </div>
        </div>

        {/* Wall */}
        <section className="mt-10">
          <p className="label mb-2">Стена</p>
          <h2 className="mb-5 text-2xl font-semibold tracking-[-0.03em]">Сообщения в профиле</h2>

          {data.isMe || !profile.wallOpen ? (
            <div className="card-quiet mb-6 p-5 text-sm text-[#958ea5]">
              {data.isMe
                ? "Это ваш профиль. Другие участники могут писать вам на стену — каждое первое сообщение даст значок «Любимчик» 💌"
                : "Пользователь закрыл стену для сообщений 🔒"}
            </div>
          ) : (
            <form
              className="card mb-6 p-5 md:p-6"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <label className="label mb-2 block" htmlFor="wall-input">Написать {user.username}</label>
              <textarea
                id="wall-input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="Пара добрых слов…"
                className="field w-full resize-y px-4 py-3 text-sm leading-relaxed"
              />
              {error && <p className="mt-2 text-xs text-[#e9a4af]">{error}</p>}
              <div className="mt-4 flex items-center justify-between">
                <span className="text-[10px] text-[#6f6884]">{draft.length} / 500</span>
                <button type="submit" disabled={sending || !draft.trim()} className="btn btn-primary rounded-full px-6 py-2.5 text-xs tracking-[0.1em]">
                  {sending ? "Отправка…" : "Отправить"}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {wall.length === 0 ? (
              <div className="card-quiet px-6 py-12 text-center">
                <span className="forum-dot mx-auto mb-4 block h-2 w-2 rounded-full bg-[#b8a2ff]" />
                <p className="text-sm text-[#d1c9e0]">Сообщений пока нет</p>
                <p className="mt-1 text-xs text-[#837b96]">Станьте первым, кто напишет на этой стене</p>
              </div>
            ) : (
              wall.map((m) => (
                <div key={m.id} className="card group flex items-start gap-3.5 p-5">
                  {m.authorUsername ? (
                    <Link href={`/profile/${encodeURIComponent(m.authorUsername)}`} className="shrink-0 transition-transform duration-300 hover:scale-105">
                      <Avatar
                        username={m.authorUsername}
                        avatarUrl={m.authorAvatar}
                        nickColor={m.authorNickColor}
                        frame={m.authorAvatarFrame}
                        shape={m.authorAvatarShape}
                        online={Boolean(m.authorShowOnline && m.authorLastSeen && nowTs - new Date(m.authorLastSeen).getTime() < 3 * 60 * 1000)}
                        className="h-11 w-11 text-sm"
                      />
                    </Link>
                  ) : (
                    <Avatar username="?" className="h-11 w-11 text-sm" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      {m.authorUsername && (
                        <Link
                          href={`/profile/${encodeURIComponent(m.authorUsername)}`}
                          className={`text-sm font-semibold hover:underline ${
                            m.authorNickStyle === "italic" ? "italic" : m.authorNickStyle === "upper" ? "uppercase" : m.authorNickStyle === "under" ? "underline underline-offset-2" : m.authorNickStyle === "bold" ? "font-black" : ""
                          }`}
                          style={{
                            color: m.authorNickColor || "#d9ccff",
                            textShadow: m.authorNickGlow && m.authorNickColor ? `0 0 12px ${m.authorNickColor}` : undefined,
                          }}
                        >
                          {m.authorUsername}
                        </Link>
                      )}
                      {m.authorBadges.slice(0, 4).map((b) => (
                        <BadgeIcon key={b.id} badge={b} size="xs" />
                      ))}
                      {m.authorStatus && <span className="hidden text-[11px] text-[#6f6884] sm:inline">{m.authorStatus}</span>}
                      <span className="text-[11px] text-[#6f6884]">{fmtTime(m.createdAt)}</span>
                      {m.canDelete && (
                        <button
                          onClick={() => remove(m.id)}
                          aria-label="Удалить сообщение"
                          className="ml-auto flex h-7 w-7 items-center justify-center rounded-full text-[#837b96] transition-all duration-300 hover:rotate-90 hover:bg-[#e9a4af]/10 hover:text-[#e9a4af]"
                        >
                          ×
                        </button>
                      )}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#d1c9e0]">{m.body}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
