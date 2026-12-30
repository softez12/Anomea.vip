"use client";

import { useState, useEffect, useCallback } from "react";

interface Reply {
  id: string;
  body: string;
  createdAt: string;
  authorUsername: string | null;
}

interface Ticket {
  id: string;
  title: string;
  description: string;
  status: "open" | "closed";
  createdAt: string;
  authorUsername: string | null;
  replies: Reply[];
}

const fmt = (s: string) =>
  new Date(s).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const STEPS = [
  { t: "Тема", d: "Одна фраза о проблеме." },
  { t: "Что произошло", d: "Шаги, после которых всё сломалось." },
  { t: "Что ожидали", d: "Как должно было работать." },
];

function CheckIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path className="dl-check" d="M5 12.5l4.2 4.2L19 7" />
    </svg>
  );
}

interface Props {
  /** Client-side hint (server prop / /api/auth/me). The API response is the final authority. */
  canManage: boolean;
  username?: string;
  /** Called when the server says our access changed (e.g. role granted/revoked). */
  onAccessChanged?: () => void;
}

export default function SupportSection({ canManage, username, onAccessChanged }: Props) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");
  // Server truth from GET /api/support: managers get all tickets,
  // members get only their own. Until the first response, fall back to the prop.
  const [serverCanManage, setServerCanManage] = useState<boolean | null>(null);
  const isManager = serverCanManage ?? canManage;
  const [filter, setFilter] = useState<"open" | "all">("open");

  const [openReply, setOpenReply] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [replyErrors, setReplyErrors] = useState<Record<string, string>>({});
  const [sendingReplyId, setSendingReplyId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setListError("");
      try {
        const res = await fetch("/api/support");
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (res.status === 401) {
            setListError("Сессия устарела. Обновите страницу и войдите снова.");
          } else {
            setListError(json.error || "Не удалось загрузить тикеты");
          }
          return;
        }
        setTickets(json.tickets || []);
        if (typeof json.canManage === "boolean") {
          setServerCanManage((prev) => {
            if (prev !== null && prev !== json.canManage) onAccessChanged?.();
            return json.canManage;
          });
        }
      } catch {
        setListError("Нет соединения");
      } finally {
        setLoading(false);
      }
    },
    [onAccessChanged]
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const submit = async () => {
    setError("");
    if (!title.trim() || !description.trim()) {
      setError("Заполните тему и описание проблемы");
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Не удалось отправить тикет");
        return;
      }
      setTitle("");
      setDescription("");
      setSent(true);
      await load(true);
    } catch {
      setError("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setSending(false);
    }
  };

  const setStatus = async (id: string, status: "open" | "closed") => {
    setActionError("");
    setBusyId(id);
    try {
      const res = await fetch("/api/support", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(json.error || "Не удалось изменить статус тикета");
        return;
      }
      await load(true);
    } catch {
      setActionError("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("Удалить тикет вместе с ответами?")) return;
    setActionError("");
    setBusyId(id);
    try {
      const res = await fetch("/api/support", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(json.error || "Не удалось удалить тикет");
        return;
      }
      await load(true);
    } catch {
      setActionError("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setBusyId(null);
    }
  };

  const sendReply = async (ticket: Ticket) => {
    const text = (drafts[ticket.id] || "").trim();
    setReplyErrors((p) => ({ ...p, [ticket.id]: "" }));
    if (!text) {
      setReplyErrors((p) => ({ ...p, [ticket.id]: "Напишите ответ" }));
      return;
    }
    setSendingReplyId(ticket.id);

    // Optimistic: show the reply instantly, roll back only on a real error.
    const optimistic: Reply = {
      id: `tmp-${ticket.id}-${Date.now()}`,
      body: text,
      createdAt: new Date().toISOString(),
      authorUsername: username || "команда",
    };
    setTickets((prev) =>
      prev.map((t) => (t.id === ticket.id ? { ...t, status: "open", replies: [...t.replies, optimistic] } : t))
    );
    setDrafts((p) => ({ ...p, [ticket.id]: "" }));
    setOpenReply(null);

    try {
      const res = await fetch("/api/support/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId: ticket.id, body: text }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTickets((prev) =>
          prev.map((t) =>
            t.id === ticket.id ? { ...t, replies: t.replies.filter((r) => r.id !== optimistic.id) } : t
          )
        );
        setDrafts((p) => ({ ...p, [ticket.id]: text }));
        setOpenReply(ticket.id);
        setReplyErrors((p) => ({
          ...p,
          [ticket.id]:
            res.status === 403
              ? "Нет прав для ответа. Если вы бета-тестер — роль могла измениться, обновите страницу."
              : json.error || "Не удалось отправить ответ",
        }));
        return;
      }
      await load(true);
    } catch {
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticket.id ? { ...t, replies: t.replies.filter((r) => r.id !== optimistic.id) } : t
        )
      );
      setDrafts((p) => ({ ...p, [ticket.id]: text }));
      setOpenReply(ticket.id);
      setReplyErrors((p) => ({ ...p, [ticket.id]: "Нет соединения. Попробуйте ещё раз." }));
    } finally {
      setSendingReplyId(null);
    }
  };

  const shown = isManager ? tickets.filter((t) => filter === "all" || t.status === "open") : tickets;

  return (
    <div className="fade-in space-y-10">
      {/* Header — same rhythm as the forum */}
      <header className="forum-rise">
        <p className="label mb-2">Помощь</p>
        <h2 className="text-4xl font-semibold tracking-[-0.04em] md:text-5xl">Поддержка</h2>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#958ea5]">
          Опишите проблему. Тикет увидят владелец круга и бета-тестеры, они ответят здесь — ответ
          появится в ваших обращениях ниже.
        </p>
      </header>

      {/* Composer + steps: equal height columns */}
      <div className="grid items-stretch gap-6 lg:grid-cols-12">
        <div className="forum-rise lg:col-span-7" style={{ ["--d" as string]: "80ms" }}>
          <div className="card flex h-full flex-col p-7 md:p-8">
            {sent ? (
              <div className="fade-up flex flex-1 flex-col items-center justify-center py-8 text-center">
                <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[#b8a2ff]/30 bg-[#b8a2ff]/10 text-[#d9ccff]">
                  <CheckIcon size={20} />
                </span>
                <p className="text-lg font-medium text-[#f5f2fb]">Тикет отправлен</p>
                <p className="mt-1 text-sm text-[#958ea5]">Ответим как можно скорее.</p>
                <button onClick={() => setSent(false)} className="btn btn-ghost mt-7 rounded-full px-5 py-2.5 text-xs">
                  Написать ещё
                </button>
              </div>
            ) : (
              <form
                className="flex flex-1 flex-col gap-5"
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
              >
                <div>
                  <label className="label mb-2 block" htmlFor="support-title">Тема</label>
                  <input
                    id="support-title"
                    type="text"
                    value={title}
                    maxLength={120}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Коротко, в чём проблема"
                    className="field h-12 w-full px-4 text-sm"
                  />
                </div>
                <div className="flex flex-1 flex-col">
                  <label className="label mb-2 block" htmlFor="support-desc">Описание</label>
                  <textarea
                    id="support-desc"
                    value={description}
                    maxLength={3000}
                    rows={7}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Что произошло, что вы делали и что ожидали увидеть"
                    className="field w-full flex-1 resize-y px-4 py-3 text-sm leading-relaxed"
                  />
                </div>
                {error && <p className="text-xs text-[#e9a4af]">{error}</p>}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={sending}
                    className="btn btn-primary rounded-full px-7 py-3 text-xs tracking-[0.1em]"
                  >
                    {sending ? "Отправка…" : "Отправить тикет"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        <aside className="forum-rise lg:col-span-5" style={{ ["--d" as string]: "160ms" }}>
          <div className="card-quiet flex h-full flex-col p-7 md:p-8">
            <p className="label mb-6">Как написать</p>
            <ol className="flex-1 space-y-6">
              {STEPS.map((s, i) => (
                <li key={s.t} className="flex gap-4">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#b8a2ff]/25 bg-[#b8a2ff]/10 text-[11px] text-[#d9ccff]">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block text-sm font-medium text-[#f5f2fb]">{s.t}</span>
                    <span className="mt-1 block text-sm leading-relaxed text-[#958ea5]">{s.d}</span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-8 border-t border-white/[0.06] pt-5 text-xs leading-relaxed text-[#837b96]">
              Ответ придёт в этот раздел, в список ваших обращений ниже. Срочное — лучше сразу описать подробнее.
            </p>
          </div>
        </aside>
      </div>

      {/* Ticket list: managers see everything, members see their own */}
      <section className="space-y-6">
        <div className="forum-rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="label mb-2">{isManager ? "Для команды" : "Ваши обращения"}</p>
            <h3 className="text-2xl font-semibold tracking-[-0.03em]">{isManager ? "Тикеты" : "Мои тикеты"}</h3>
          </div>
          {isManager && (
            <div className="tabs self-start">
              <button data-active={filter === "open"} onClick={() => setFilter("open")} className="tab">
                Открытые
              </button>
              <button data-active={filter === "all"} onClick={() => setFilter("all")} className="tab">
                Все
              </button>
            </div>
          )}
        </div>

        {actionError && (
          <p className="card-quiet border-[#e9a4af]/25 p-4 text-center text-sm text-[#e9a4af]">{actionError}</p>
        )}

        {loading ? (
          <p className="py-12 text-center text-xs text-[#958ea5]">Загрузка…</p>
        ) : listError ? (
          <div className="card-quiet p-6 text-center">
            <p className="text-sm text-[#e9a4af]">{listError}</p>
            <button onClick={() => load()} className="btn btn-ghost mt-4 rounded-full px-5 py-2.5 text-xs">
              Попробовать ещё раз
            </button>
          </div>
        ) : shown.length === 0 ? (
          <div className="card-quiet forum-rise px-6 py-14 text-center">
            <span className="forum-dot mx-auto mb-4 block h-2 w-2 rounded-full bg-[#b8a2ff]" />
            <p className="text-sm text-[#d1c9e0]">
              {isManager
                ? filter === "open"
                  ? "Открытых тикетов нет"
                  : "Тикетов пока нет"
                : "Вы ещё не отправляли тикетов"}
            </p>
          </div>
        ) : (
          <ul className="space-y-4">
            {shown.map((t, i) => (
              <li
                key={t.id}
                className="card forum-card forum-rise p-6 md:p-7"
                style={{ ["--d" as string]: `${Math.min(i, 8) * 70}ms` }}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h4 className="text-base font-semibold tracking-[-0.02em] text-[#f5f2fb]">{t.title}</h4>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] tracking-[0.05em] ${
                          t.status === "open"
                            ? "border border-[#b8a2ff]/25 bg-[#b8a2ff]/10 text-[#d9ccff]"
                            : "border border-white/10 bg-white/[0.04] text-[#958ea5]"
                        }`}
                      >
                        {t.status === "open" ? "открыт" : "закрыт"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#837b96]">
                      {t.authorUsername || "—"} · {fmt(t.createdAt)}
                    </p>
                  </div>
                  {isManager && (
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        onClick={() => setStatus(t.id, t.status === "open" ? "closed" : "open")}
                        disabled={busyId === t.id}
                        className="btn btn-sand rounded-full px-4 py-2 text-xs"
                      >
                        {t.status === "open" ? "Закрыть" : "Открыть снова"}
                      </button>
                      <button
                        onClick={() => remove(t.id)}
                        disabled={busyId === t.id}
                        aria-label="Удалить тикет"
                        className="forum-press flex h-9 w-9 items-center justify-center rounded-full text-[#837b96] transition-all duration-300 hover:rotate-90 hover:bg-[#e9a4af]/10 hover:text-[#e9a4af] disabled:opacity-40"
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>

                <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[#958ea5]">{t.description}</p>

                {/* Replies thread */}
                {t.replies.length > 0 && (
                  <div className="mt-5 space-y-3 border-l border-[#b8a2ff]/20 pl-5">
                    {t.replies.map((r) => (
                      <div key={r.id} className={r.id.startsWith("tmp-") ? "opacity-60" : undefined}>
                        <p className="text-[11px] text-[#837b96]">
                          <span className="text-[#d9ccff]">{r.authorUsername || "команда"}</span> · {fmt(r.createdAt)}
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[#d1c9e0]">{r.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Reply composer (managers only): expands smoothly */}
                {isManager && (
                  <>
                    <div className="mt-5 flex justify-end">
                      <button
                        onClick={() => {
                          setReplyErrors((p) => ({ ...p, [t.id]: "" }));
                          setOpenReply(openReply === t.id ? null : t.id);
                        }}
                        className={`btn rounded-full px-5 py-2.5 text-xs ${openReply === t.id ? "btn-ghost" : "btn-primary"}`}
                      >
                        {openReply === t.id ? "Отмена" : "Ответить"}
                      </button>
                    </div>
                    <div className="forum-composer" data-open={openReply === t.id} inert={openReply !== t.id}>
                      <div>
                        <form
                          className="mt-4 space-y-3"
                          onSubmit={(e) => {
                            e.preventDefault();
                            sendReply(t);
                          }}
                        >
                          <textarea
                            value={drafts[t.id] || ""}
                            maxLength={2000}
                            rows={3}
                            onChange={(e) => setDrafts((p) => ({ ...p, [t.id]: e.target.value }))}
                            placeholder="Ответ участнику"
                            aria-label="Ответ участнику"
                            className="field w-full resize-y px-4 py-3 text-sm leading-relaxed"
                          />
                          {replyErrors[t.id] && <p className="text-xs text-[#e9a4af]">{replyErrors[t.id]}</p>}
                          <div className="flex justify-end">
                            <button
                              type="submit"
                              disabled={sendingReplyId === t.id}
                              className="btn btn-primary rounded-full px-6 py-2.5 text-xs tracking-[0.1em]"
                            >
                              {sendingReplyId === t.id ? "Отправка…" : "Отправить ответ"}
                            </button>
                          </div>
                        </form>
                      </div>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
