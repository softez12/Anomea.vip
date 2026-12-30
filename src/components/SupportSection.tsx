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

export default function SupportSection({ canManage }: { canManage: boolean }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(canManage);
  const [listError, setListError] = useState("");
  const [filter, setFilter] = useState<"open" | "all">("open");

  const [openReply, setOpenReply] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyError, setReplyError] = useState("");
  const [replying, setReplying] = useState(false);

  const load = useCallback(async () => {
    if (!canManage) return;
    setLoading(true);
    setListError("");
    try {
      const res = await fetch("/api/support");
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setListError(json.error || "Не удалось загрузить тикеты");
        return;
      }
      setTickets(json.tickets || []);
    } catch {
      setListError("Нет соединения");
    } finally {
      setLoading(false);
    }
  }, [canManage]);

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
      if (canManage) await load();
    } catch {
      setError("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setSending(false);
    }
  };

  const setStatus = async (id: string, status: "open" | "closed") => {
    const res = await fetch("/api/support", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) await load();
  };

  const remove = async (id: string) => {
    if (!window.confirm("Удалить тикет вместе с ответами?")) return;
    const res = await fetch("/api/support", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) await load();
  };

  const sendReply = async (ticketId: string) => {
    setReplyError("");
    if (!replyText.trim()) {
      setReplyError("Напишите ответ");
      return;
    }
    setReplying(true);
    try {
      const res = await fetch("/api/support/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId, body: replyText }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setReplyError(json.error || "Не удалось отправить ответ");
        return;
      }
      setReplyText("");
      setOpenReply(null);
      await load();
    } catch {
      setReplyError("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setReplying(false);
    }
  };

  const shown = tickets.filter((t) => filter === "all" || t.status === "open");

  return (
    <div className="fade-in space-y-10">
      {/* Header — same rhythm as the forum */}
      <header className="forum-rise">
        <p className="label mb-2">Помощь</p>
        <h2 className="text-4xl font-semibold tracking-[-0.04em] md:text-5xl">Поддержка</h2>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#958ea5]">
          Опишите проблему. Тикет увидят владелец круга и бета-тестеры, они ответят здесь.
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
              <div className="flex flex-1 flex-col gap-5">
                <div>
                  <label className="label mb-2 block">Тема</label>
                  <input
                    type="text"
                    value={title}
                    maxLength={120}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Коротко, в чём проблема"
                    className="field h-12 w-full px-4 text-sm"
                  />
                </div>
                <div className="flex flex-1 flex-col">
                  <label className="label mb-2 block">Описание</label>
                  <textarea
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
                    onClick={submit}
                    disabled={sending}
                    className="btn btn-primary rounded-full px-7 py-3 text-xs tracking-[0.1em]"
                  >
                    {sending ? "Отправка…" : "Отправить тикет"}
                  </button>
                </div>
              </div>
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
              Ответ придёт в этот раздел. Срочное — лучше сразу описать подробнее.
            </p>
          </div>
        </aside>
      </div>

      {/* Manager: ticket list with replies */}
      {canManage && (
        <section className="space-y-6">
          <div className="forum-rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="label mb-2">Для команды</p>
              <h3 className="text-2xl font-semibold tracking-[-0.03em]">Тикеты</h3>
            </div>
            <div className="tabs self-start">
              <button data-active={filter === "open"} onClick={() => setFilter("open")} className="tab">
                Открытые
              </button>
              <button data-active={filter === "all"} onClick={() => setFilter("all")} className="tab">
                Все
              </button>
            </div>
          </div>

          {loading ? (
            <p className="py-12 text-center text-xs text-[#958ea5]">Загрузка…</p>
          ) : listError ? (
            <p className="card-quiet p-6 text-center text-sm text-[#e9a4af]">{listError}</p>
          ) : shown.length === 0 ? (
            <div className="card-quiet forum-rise px-6 py-14 text-center">
              <span className="forum-dot mx-auto mb-4 block h-2 w-2 rounded-full bg-[#b8a2ff]" />
              <p className="text-sm text-[#d1c9e0]">Открытых тикетов нет</p>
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
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        onClick={() => setStatus(t.id, t.status === "open" ? "closed" : "open")}
                        className="btn btn-sand rounded-full px-4 py-2 text-xs"
                      >
                        {t.status === "open" ? "Закрыть" : "Открыть снова"}
                      </button>
                      <button
                        onClick={() => remove(t.id)}
                        aria-label="Удалить тикет"
                        className="forum-press flex h-9 w-9 items-center justify-center rounded-full text-[#837b96] transition-all duration-300 hover:rotate-90 hover:bg-[#e9a4af]/10 hover:text-[#e9a4af]"
                      >
                        ×
                      </button>
                    </div>
                  </div>

                  <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[#958ea5]">{t.description}</p>

                  {/* Replies thread */}
                  {t.replies.length > 0 && (
                    <div className="mt-5 space-y-3 border-l border-[#b8a2ff]/20 pl-5">
                      {t.replies.map((r) => (
                        <div key={r.id} className="forum-rise">
                          <p className="text-[11px] text-[#837b96]">
                            <span className="text-[#d9ccff]">{r.authorUsername || "команда"}</span> · {fmt(r.createdAt)}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[#d1c9e0]">{r.body}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Reply composer: expands smoothly */}
                  <div className="mt-5 flex justify-end">
                    <button
                      onClick={() => {
                        setReplyError("");
                        setReplyText("");
                        setOpenReply(openReply === t.id ? null : t.id);
                      }}
                      className={`btn rounded-full px-5 py-2.5 text-xs ${openReply === t.id ? "btn-ghost" : "btn-primary"}`}
                    >
                      {openReply === t.id ? "Отмена" : "Ответить"}
                    </button>
                  </div>
                  <div className="forum-composer" data-open={openReply === t.id} inert={openReply !== t.id}>
                    <div>
                      <div className="mt-4 space-y-3">
                        <textarea
                          value={replyText}
                          maxLength={2000}
                          rows={3}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Ответ участнику"
                          className="field w-full resize-y px-4 py-3 text-sm leading-relaxed"
                        />
                        {replyError && <p className="text-xs text-[#e9a4af]">{replyError}</p>}
                        <div className="flex justify-end">
                          <button
                            onClick={() => sendReply(t.id)}
                            disabled={replying}
                            className="btn btn-primary rounded-full px-6 py-2.5 text-xs tracking-[0.1em]"
                          >
                            {replying ? "Отправка…" : "Отправить ответ"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
