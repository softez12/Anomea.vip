"use client";

import { useState, useEffect, useCallback } from "react";

interface Ticket {
  id: string;
  title: string;
  description: string;
  status: "open" | "closed";
  createdAt: string;
  authorUsername: string | null;
}

const fmt = (s: string) =>
  new Date(s).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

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
    if (!window.confirm("Удалить тикет?")) return;
    const res = await fetch("/api/support", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) await load();
  };

  const shown = tickets.filter((t) => filter === "all" || t.status === "open");

  return (
    <div className="fade-in space-y-7">
      <div>
        <p className="label mb-2">Помощь</p>
        <h2 className="text-3xl font-semibold tracking-[-0.035em] md:text-4xl">
          Поддержка
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#958ea5]">
          Опишите проблему. Тикет увидят владелец круга и бета-тестеры.
        </p>
      </div>

      {/* Composer + tips, full width like other sections */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="card p-6 md:p-8">
        {sent ? (
          <div className="fade-up py-6 text-center">
            <span className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-[#b8a2ff]/30 bg-[#b8a2ff]/10">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#d9ccff"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12.5l4.2 4.2L19 7" />
              </svg>
            </span>
            <p className="text-base font-medium text-[#f5f2fb]">
              Тикет отправлен
            </p>
            <p className="mt-1 text-sm text-[#958ea5]">
              Мы посмотрим и ответим как можно скорее.
            </p>
            <button
              onClick={() => setSent(false)}
              className="btn btn-ghost mt-6 rounded-full px-5 py-2.5 text-xs"
            >
              Написать ещё
            </button>
          </div>
        ) : (
          <div className="grid gap-4">
            <div>
              <label className="label mb-2 block">Тема</label>
              <input
                type="text"
                value={title}
                maxLength={120}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Коротко, в чём проблема"
                className="field w-full px-4 py-3 text-sm"
              />
            </div>
            <div>
              <label className="label mb-2 block">Описание</label>
              <textarea
                value={description}
                maxLength={3000}
                rows={6}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Что произошло, что вы делали и что ожидали увидеть"
                className="field w-full resize-y px-4 py-3 text-sm leading-relaxed"
              />
            </div>
            {error && <p className="text-xs text-[#e9a4af]">{error}</p>}
            <div className="flex justify-end">
              <button
                onClick={submit}
                disabled={sending}
                className="btn btn-primary rounded-full px-6 py-2.5 text-xs tracking-[0.1em]"
              >
                {sending ? "Отправка…" : "Отправить тикет"}
              </button>
            </div>
          </div>
        )}
      </div>

      <aside className="card-quiet flex flex-col gap-5 p-6">
        <p className="label">Как написать</p>
        <ul className="space-y-4 text-sm leading-relaxed text-[#958ea5]">
          <li><span className="block text-[#f5f2fb]">1. Тема</span>Одна фраза о проблеме.</li>
          <li><span className="block text-[#f5f2fb]">2. Что произошло</span>Шаги, после которых всё сломалось.</li>
          <li><span className="block text-[#f5f2fb]">3. Что ожидали</span>Как должно было работать.</li>
        </ul>
        <p className="mt-auto text-xs leading-relaxed text-[#837b96]">
          Ответ придёт на ваш аккаунт в круге. Срочное — лучше сразу описать подробнее.
        </p>
      </aside>
      </div>

      {/* Manager list */}
      {canManage && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="label">Тикеты</p>
            <div className="tabs">
              <button
                data-active={filter === "open"}
                onClick={() => setFilter("open")}
                className="tab"
              >
                Открытые
              </button>
              <button
                data-active={filter === "all"}
                onClick={() => setFilter("all")}
                className="tab"
              >
                Все
              </button>
            </div>
          </div>

          {loading ? (
            <p className="py-10 text-center text-xs text-[#958ea5]">
              Загрузка…
            </p>
          ) : listError ? (
            <p className="card-quiet p-6 text-center text-sm text-[#e9a4af]">
              {listError}
            </p>
          ) : shown.length === 0 ? (
            <div className="card-quiet px-6 py-12 text-center">
              <p className="text-sm text-[#d1c9e0]">Открытых тикетов нет</p>
            </div>
          ) : (
            <ul className="card divide-y divide-white/[0.06] overflow-hidden">
              {shown.map((t, i) => (
                <li
                  key={t.id}
                  className="forum-rise px-5 py-5"
                  style={{ ["--d" as string]: `${Math.min(i, 10) * 45}ms` }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[#f5f2fb]">
                          {t.title}
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] tracking-[0.04em] ${
                            t.status === "open"
                              ? "border border-[#b8a2ff]/25 bg-[#b8a2ff]/10 text-[#d9ccff]"
                              : "border border-white/10 bg-white/[0.04] text-[#958ea5]"
                          }`}
                        >
                          {t.status === "open" ? "открыт" : "закрыт"}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#837b96]">
                        {t.authorUsername || "—"} · {fmt(t.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        onClick={() =>
                          setStatus(
                            t.id,
                            t.status === "open" ? "closed" : "open",
                          )
                        }
                        className="btn btn-sand rounded-full px-4 py-2 text-xs"
                      >
                        {t.status === "open" ? "Закрыть" : "Открыть снова"}
                      </button>
                      <button
                        onClick={() => remove(t.id)}
                        aria-label="Удалить тикет"
                        className="forum-press flex h-8 w-8 items-center justify-center rounded-full text-[#837b96] transition-all duration-300 hover:rotate-90 hover:bg-[#e9a4af]/10 hover:text-[#e9a4af]"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#958ea5]">
                    {t.description}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
