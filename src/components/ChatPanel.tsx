"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import Avatar from "./Avatar";
import BadgeIcon, { type BadgeLike } from "./BadgeIcon";

interface ChatMessage {
  id: string;
  body: string;
  createdAt: string;
  authorId: string | null;
  authorUsername: string | null;
  authorAvatar: string | null;
  authorAvatarFrame?: string;
  authorNickGlow?: boolean;
  authorNickStyle?: string;
  authorAvatarShape?: string;
  authorShowOnline?: boolean;
  authorLastSeen?: string | null;
  authorStatus?: string;
  authorNickColor: string;
  authorBadges: BadgeLike[];
  canDelete: boolean;
}

const fmt = (s: string) =>
  new Date(s).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const POLL_MS = 7000;

/** Forum chat: smart polling (paused on hidden tabs), click avatar → profile. */
export default function ChatPanel() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const scrollBottom = useCallback((force = false) => {
    const el = scrollRef.current;
    if (!el || !bottomRef.current) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (force || nearBottom) bottomRef.current.scrollIntoView({ block: "end" });
  }, []);

  const loadInitial = useCallback(async () => {
    setError("");
    try {
      const res = await fetch("/api/chat?limit=60");
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Не удалось загрузить чат");
        return;
      }
      setMessages(json.messages || []);
      setNowTs(Date.now());
      requestAnimationFrame(() => scrollBottom(true));
    } catch {
      setError("Нет соединения");
    } finally {
      setLoading(false);
    }
  }, [scrollBottom]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadInitial();
  }, [loadInitial]);

  // Poll only new messages; pause while the tab is hidden (saves invocations).
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (!last) return prev;
        fetch(`/api/chat?since=${encodeURIComponent(last.createdAt)}&limit=100`)
          .then((r) => (r.ok ? r.json() : null))
          .then((json) => {
            if (!alive || !json?.messages?.length) return;
            setNowTs(Date.now());
            setMessages((cur) => {
              const known = new Set(cur.map((m) => m.id));
              const fresh = (json.messages as ChatMessage[]).filter((m) => !known.has(m.id));
              return fresh.length ? [...cur, ...fresh].slice(-300) : cur;
            });
            requestAnimationFrame(() => scrollBottom());
          })
          .catch(() => {});
        return prev;
      });
    };
    const timer = setInterval(poll, POLL_MS);
    const onVis = () => {
      if (document.visibilityState === "visible") poll();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [scrollBottom]);

  const send = async () => {
    const text = draft.trim();
    setSendError("");
    if (!text) return;
    setSending(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSendError(json.error || "Не удалось отправить сообщение");
        return;
      }
      setDraft("");
      await loadInitial();
    } catch {
      setSendError("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setSending(false);
    }
  };

  const remove = async (id: string) => {
    try {
      const res = await fetch("/api/chat", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) setMessages((prev) => prev.filter((m) => m.id !== id));
    } catch {
      // keep the message on screen if the network hiccuped
    }
  };

  return (
    <div className="card forum-rise flex flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4 md:px-6">
        <div>
          <h3 className="text-base font-semibold tracking-[-0.02em]">Чат круга</h3>
          <p className="mt-0.5 text-[11px] text-[#837b96]">Нажми на аватар, чтобы открыть профиль участника</p>
        </div>
        <span className="forum-dot h-2 w-2 shrink-0 rounded-full bg-[#a9d8c0]" aria-hidden />
      </div>

      <div ref={scrollRef} className="chat-scroll h-[420px] space-y-4 overflow-y-auto px-5 py-5 md:px-6">
        {loading ? (
          <p className="py-16 text-center text-xs text-[#958ea5]">Загрузка…</p>
        ) : error ? (
          <div className="py-14 text-center">
            <p className="text-sm text-[#e9a4af]">{error}</p>
            <button onClick={loadInitial} className="btn btn-ghost mt-4 rounded-full px-5 py-2.5 text-xs">
              Попробовать ещё раз
            </button>
          </div>
        ) : messages.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-[#d1c9e0]">В чате пока тихо</p>
            <p className="mt-1 text-xs text-[#837b96]">Напиши первое сообщение</p>
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="chat-msg group flex items-start gap-3">
              {m.authorUsername ? (
                <Link href={`/profile/${encodeURIComponent(m.authorUsername)}`} aria-label={`Профиль ${m.authorUsername}`} className="shrink-0 transition-transform duration-300 hover:scale-105">
                  <Avatar
                    username={m.authorUsername}
                    avatarUrl={m.authorAvatar}
                    nickColor={m.authorNickColor}
                    frame={m.authorAvatarFrame}
                    shape={m.authorAvatarShape}
                    online={Boolean(m.authorShowOnline && m.authorLastSeen && nowTs - new Date(m.authorLastSeen).getTime() < 3 * 60 * 1000)}
                    className="h-10 w-10 text-sm"
                  />
                </Link>
              ) : (
                <Avatar username="?" className="h-10 w-10 text-sm" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {m.authorUsername ? (
                    <Link
                      href={`/profile/${encodeURIComponent(m.authorUsername)}`}
                      className={`text-[13px] font-semibold hover:underline ${
                        m.authorNickStyle === "italic" ? "italic" : m.authorNickStyle === "upper" ? "uppercase" : m.authorNickStyle === "under" ? "underline underline-offset-2" : m.authorNickStyle === "bold" ? "font-black" : ""
                      }`}
                      style={{
                        color: m.authorNickColor || "#d9ccff",
                        textShadow: m.authorNickGlow && m.authorNickColor ? `0 0 12px ${m.authorNickColor}` : undefined,
                      }}
                    >
                      {m.authorUsername}
                    </Link>
                  ) : (
                    <span className="text-[13px] font-semibold text-[#958ea5]">—</span>
                  )}
                  {m.authorStatus && <span className="hidden text-[10px] text-[#6f6884] md:inline">{m.authorStatus}</span>}
                  {m.authorBadges.slice(0, 4).map((b) => (
                    <BadgeIcon key={b.id} badge={b} size="xs" />
                  ))}
                  <span className="text-[10px] text-[#6f6884]">{fmt(m.createdAt)}</span>
                  {m.canDelete && (
                    <button
                      onClick={() => remove(m.id)}
                      aria-label="Удалить сообщение"
                      className="ml-auto flex h-6 w-6 items-center justify-center rounded-full text-[#6f6884] opacity-0 transition-all duration-200 hover:bg-[#e9a4af]/10 hover:text-[#e9a4af] group-hover:opacity-100"
                    >
                      ×
                    </button>
                  )}
                </div>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#d1c9e0]">{m.body}</p>
              </div>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <form
        className="border-t border-white/[0.06] px-4 py-3.5 md:px-5"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {sendError && <p className="mb-2 px-1 text-xs text-[#e9a4af]">{sendError}</p>}
        <div className="flex items-center gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={500}
            placeholder="Сообщение в чат…"
            aria-label="Сообщение в чат"
            className="field h-11 min-w-0 flex-1 rounded-full px-4 text-sm"
          />
          <button type="submit" disabled={sending || !draft.trim()} className="btn btn-primary h-11 shrink-0 rounded-full px-5 text-xs tracking-[0.1em]">
            {sending ? "…" : "Отправить"}
          </button>
        </div>
      </form>
    </div>
  );
}
