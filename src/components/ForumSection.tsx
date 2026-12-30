"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import ChatPanel from "./ChatPanel";
import QuestsPanel from "./QuestsPanel";

type Kind = "kfg" | "media" | "news";

interface Post {
  id: string;
  kind: Kind;
  title: string;
  description: string;
  link: string | null;
  createdAt: string;
  authorUsername: string | null;
  canDelete: boolean;
}

interface SectionState {
  posts: Post[];
  canPost: boolean;
  error: string;
}

const SECTIONS: { id: Kind; label: string; hint: string; access: string; action: string }[] = [
  {
    id: "kfg",
    label: "КФГ",
    hint: "Конфиги, которыми делятся участники. Файл загрузите на любой файловый обменник и оставьте ссылку.",
    access: "открыто всем",
    action: "Поделиться КФГ",
  },
  {
    id: "media",
    label: "Медиа",
    hint: "Материалы медиа-команды круга.",
    access: "для медиа",
    action: "Новая публикация",
  },
  {
    id: "news",
    label: "Новости",
    hint: "Важное от владельца круга. Здесь только главное.",
    access: "только владелец",
    action: "Написать новость",
  },
];

const EMPTY: SectionState = { posts: [], canPost: false, error: "" };

function SectionIcon({ kind }: { kind: Kind }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (kind === "kfg") {
    return (
      <svg {...common}>
        <path d="M4 6h16M4 12h10M4 18h7" />
        <circle cx="18" cy="16" r="2.5" />
      </svg>
    );
  }
  if (kind === "media") {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="14" rx="3" />
        <path d="M10 9.5v5l4-2.5z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M5 5h11a3 3 0 0 1 3 3v11H8a3 3 0 0 1-3-3z" />
      <path d="M9 9h5M9 13h5" />
    </svg>
  );
}

const fmtDate = (s: string) =>
  new Date(s).toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" });

function hostOf(link: string): string {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return link;
  }
}

export default function ForumSection() {
  const [kind, setKind] = useState<Kind>("kfg");
  const [special, setSpecial] = useState<null | "chat" | "quests">(null);
  const [data, setData] = useState<Record<Kind, SectionState>>({ kfg: EMPTY, media: EMPTY, news: EMPTY });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [link, setLink] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const loadAll = useCallback(async () => {
    const results = await Promise.all(
      SECTIONS.map(async (s) => {
        try {
          const res = await fetch(`/api/forum?kind=${s.id}`);
          const json = await res.json().catch(() => ({}));
          if (!res.ok) return [s.id, { posts: [], canPost: false, error: json.error || "Не удалось загрузить" }] as const;
          return [s.id, { posts: json.posts || [], canPost: Boolean(json.canPost), error: "" }] as const;
        } catch {
          return [s.id, { posts: [], canPost: false, error: "Нет соединения" }] as const;
        }
      })
    );
    setData(Object.fromEntries(results) as Record<Kind, SectionState>);
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadAll();
  }, [loadAll]);

  const current = SECTIONS.find((s) => s.id === kind)!;
  const cur = data[kind];

  const visiblePosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cur.posts;
    return cur.posts.filter(
      (p) => p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
    );
  }, [cur.posts, query]);

  const switchKind = (k: Kind) => {
    setSpecial(null);
    setKind(k);
    setOpen(false);
    setFormError("");
    setQuery("");
  };

  const handlePublish = async () => {
    setFormError("");
    if (!title.trim() || !description.trim()) {
      setFormError("Заполните название и описание");
      return;
    }
    if (kind === "kfg" && !link.trim()) {
      setFormError("Добавьте ссылку на файловый обменник");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/forum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, title, description, link: kind === "kfg" ? link : undefined }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(json.error || "Не удалось опубликовать");
        return;
      }
      setTitle("");
      setDescription("");
      setLink("");
      setOpen(false);
      await loadAll();
    } catch {
      setFormError("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Удалить запись?")) return;
    setFormError("");
    try {
      const res = await fetch("/api/forum", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setFormError(json.error || "Не удалось удалить запись");
        return;
      }
      await loadAll();
    } catch {
      setFormError("Нет соединения. Попробуйте ещё раз.");
    }
  };

  return (
    <div className="fade-in space-y-7">
      {/* Top bar */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="label mb-2">Круг</p>
          <h1 className="text-4xl font-semibold tracking-[-0.04em] md:text-5xl">Форум</h1>
        </div>
        <div className={`flex items-center gap-2 ${special ? "hidden" : ""}`}>
          <div className="relative w-full md:w-72">
            <svg
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#837b96]"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по разделу"
              className="field h-11 w-full pl-10 pr-4 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Sections */}
      <div>
        <p className="label mb-3">Разделы</p>
        <ul className="card overflow-hidden p-1.5">
          {SECTIONS.map((s, i) => {
            const d = data[s.id];
            const latest = d.posts[0];
            const active = s.id === kind;
            return (
              <li key={s.id} style={{ animationDelay: `${i * 70}ms` }} className="fade-up">
                <button
                  onClick={() => switchKind(s.id)}
                  data-active={active}
                  className="forum-row group flex w-full items-center gap-4 rounded-[14px] px-4 py-4 text-left"
                >
                  <span className="forum-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-white/10 bg-white/[0.03] text-[#b8a2ff]">
                    <SectionIcon kind={s.id} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#f5f2fb]">{s.label}</span>
                      <span className="rounded-full border border-[#b8a2ff]/25 bg-[#b8a2ff]/10 px-2 py-0.5 text-[10px] tracking-[0.04em] text-[#d9ccff]">
                        {s.access}
                      </span>
                    </span>
                    <span className="mt-1 line-clamp-1 block text-xs text-[#958ea5]">{s.hint}</span>
                  </span>
                  <span className="hidden w-16 shrink-0 text-center sm:block">
                    <span className="block text-lg font-semibold text-[#f5f2fb]">{loading ? "—" : d.posts.length}</span>
                    <span className="text-[10px] uppercase tracking-[0.12em] text-[#837b96]">записей</span>
                  </span>
                  <span className="hidden w-52 shrink-0 md:block">
                    {latest ? (
                      <>
                        <span className="block truncate text-xs text-[#d1c9e0]">{latest.title}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-[#837b96]">
                          {fmtDate(latest.createdAt)} · {latest.authorUsername || "—"}
                        </span>
                      </>
                    ) : (
                      <span className="text-[11px] text-[#837b96]">Пока пусто</span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
          {(
            [
              { id: "chat" as const, label: "Чат", hint: "Общение круга — живые сообщения", access: "всем участникам" },
              { id: "quests" as const, label: "Задания и ачивки", hint: "Квесты, значки и ваш прогресс", access: "все значки" },
            ]
          ).map((s, i) => (
            <li key={s.id} style={{ animationDelay: `${(i + 3) * 70}ms` }} className="fade-up">
              <button
                onClick={() => setSpecial(s.id)}
                data-active={special === s.id}
                className="forum-row group flex w-full items-center gap-4 rounded-[14px] px-4 py-4 text-left"
              >
                <span className="forum-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-white/10 bg-white/[0.03] text-[#b8a2ff]">
                  {s.id === "chat" ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                    </svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <circle cx="12" cy="9" r="5" />
                      <path d="M8.6 13.2 7.2 22l4.8-2.8L16.8 22l-1.4-8.8" />
                    </svg>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#f5f2fb]">{s.label}</span>
                    <span className="rounded-full border border-[#b8a2ff]/25 bg-[#b8a2ff]/10 px-2 py-0.5 text-[10px] tracking-[0.04em] text-[#d9ccff]">
                      {s.access}
                    </span>
                  </span>
                  <span className="mt-1 line-clamp-1 block text-xs text-[#958ea5]">{s.hint}</span>
                </span>
                <span className="hidden shrink-0 text-lg text-[#6f6884] transition-transform duration-300 group-hover:translate-x-1 sm:block">›</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {special === "chat" ? (
        <ChatPanel />
      ) : special === "quests" ? (
        <QuestsPanel />
      ) : (
      <>
      {/* Section header + composer toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.03em]">{current.label}</h2>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-[#958ea5]">{current.hint}</p>
        </div>
        {cur.canPost && (
          <button
            onClick={() => setOpen((v) => !v)}
            className={`btn rounded-full px-5 py-2.5 text-xs tracking-[0.1em] ${open ? "btn-ghost" : "btn-primary"}`}
          >
            {open ? "Закрыть" : current.action}
          </button>
        )}
      </div>

      {/* Composer */}
      {cur.canPost && (
        <div className="forum-composer" data-open={open} inert={!open}>
          <div>
            <div className="card p-6 md:p-7">
              <div className="grid gap-4">
                <div>
                  <label className="label mb-2 block">Название</label>
                  <input
                    type="text"
                    value={title}
                    maxLength={120}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={kind === "kfg" ? "Например: конфиг для стримов" : "Короткий заголовок"}
                    className="field w-full px-4 py-3 text-sm"
                  />
                </div>
                <div>
                  <label className="label mb-2 block">Описание</label>
                  <textarea
                    value={description}
                    maxLength={3000}
                    rows={4}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Что внутри и как пользоваться"
                    className="field w-full resize-y px-4 py-3 text-sm leading-relaxed"
                  />
                </div>
                {kind === "kfg" && (
                  <div>
                    <label className="label mb-2 block">Ссылка на файл</label>
                    <input
                      type="url"
                      value={link}
                      onChange={(e) => setLink(e.target.value)}
                      placeholder="https://…"
                      className="field w-full px-4 py-3 text-sm"
                    />
                    <p className="mt-2 text-[11px] leading-relaxed text-[#837b96]">
                      Файлы здесь не загружаются. Подойдёт ссылка с любого файлового обменника.
                    </p>
                  </div>
                )}
              </div>
              {formError && <p className="mt-4 text-xs text-[#e9a4af]">{formError}</p>}
              <div className="mt-6 flex items-center justify-end gap-3">
                <button onClick={() => setOpen(false)} className="btn btn-ghost rounded-full px-5 py-2.5 text-xs">
                  Отмена
                </button>
                <button
                  onClick={handlePublish}
                  disabled={saving}
                  className="btn btn-primary rounded-full px-6 py-2.5 text-xs tracking-[0.1em]"
                >
                  {saving ? "Публикация…" : "Опубликовать"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Posts list */}
      {loading ? (
        <p className="py-16 text-center text-xs text-[#958ea5]">Загрузка…</p>
      ) : cur.error ? (
        <p className="card-quiet p-8 text-center text-sm text-[#e9a4af]">{cur.error}</p>
      ) : visiblePosts.length === 0 ? (
        <div className="card-quiet flex flex-col items-center px-6 py-14 text-center">
          <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-white/10">
            <span className="forum-dot h-2 w-2 rounded-full bg-[#b8a2ff]" />
          </span>
          <p className="text-sm text-[#d1c9e0]">{query ? "Ничего не найдено" : "Здесь пока тихо"}</p>
          <p className="mt-1 text-xs text-[#837b96]">
            {query ? "Попробуйте другой запрос" : "Станьте первым, кто что-то опубликует"}
          </p>
        </div>
      ) : (
        <ul className="card divide-y divide-white/[0.06] overflow-hidden">
          {visiblePosts.map((p, i) => (
            <li
              key={p.id}
              className="forum-rise group flex items-start gap-4 px-5 py-4 transition-colors duration-300 hover:bg-white/[0.025]"
              style={{ ["--d" as string]: `${Math.min(i, 10) * 45}ms` }}
            >
              <span className="forum-avatar mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-xs text-[#d1c9e0]">
                {(p.authorUsername || "?").charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[#f5f2fb]">{p.title}</h3>
                  {p.kind === "kfg" && p.link && (
                    <span className="rounded-full bg-white/[0.05] px-2 py-0.5 text-[10px] text-[#958ea5]">
                      {hostOf(p.link)}
                    </span>
                  )}
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[#958ea5]">{p.description}</p>
                <p className="mt-2 text-[11px] text-[#837b96]">
                  {p.authorUsername || "—"} · {fmtDate(p.createdAt)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {p.kind === "kfg" && p.link && (
                  <a
                    href={p.link}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="forum-link forum-btn forum-press btn btn-sand inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs"
                  >
                    Открыть
                    <span className="forum-arrow inline-block">↗</span>
                  </a>
                )}
                {p.canDelete && (
                  <button
                    onClick={() => handleDelete(p.id)}
                    aria-label="Удалить"
                    title="Удалить"
                    className="forum-press flex h-8 w-8 items-center justify-center rounded-full text-[#837b96] transition-all duration-300 hover:rotate-90 hover:bg-[#e9a4af]/10 hover:text-[#e9a4af]"
                  >
                    ×
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      </>
      )}
    </div>
  );
}
