"use client";

import { useState, useEffect, useCallback } from "react";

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

const SECTIONS: { id: Kind; label: string; title: string; hint: string; action: string }[] = [
  {
    id: "kfg",
    label: "КФГ",
    title: "Конфиги, которыми делятся",
    hint: "Загрузите файл на любой файловый обменник и оставьте ссылку. Так конфиги остаются у всех под рукой.",
    action: "Поделиться КФГ",
  },
  {
    id: "media",
    label: "Медиа",
    title: "Медиа круга",
    hint: "Материалы от медиа-команды. Публиковать здесь могут участники с ролью «Медиа».",
    action: "Новая публикация",
  },
  {
    id: "news",
    label: "Новости",
    title: "Новости круга",
    hint: "Важное от владельца. Здесь только главное.",
    action: "Написать новость",
  },
];

const fmtDate = (s: string) =>
  new Date(s).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });

function hostOf(link: string): string {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return link;
  }
}

function Avatar({ name }: { name: string | null }) {
  return (
    <span className="forum-avatar flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#f5f2fb]/10 bg-[#f5f2fb]/[0.04] text-xs text-[#d1c9e0]">
      {(name || "?").charAt(0).toUpperCase()}
    </span>
  );
}

export default function ForumSection() {
  const [kind, setKind] = useState<Kind>("kfg");
  const [posts, setPosts] = useState<Post[]>([]);
  const [canPost, setCanPost] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [link, setLink] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(async (k: Kind) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/forum?kind=${k}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Не удалось загрузить раздел");
        setPosts([]);
        setCanPost(false);
        return;
      }
      setPosts(data.posts || []);
      setCanPost(Boolean(data.canPost));
    } catch {
      setError("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(kind);
  }, [kind, load]);

  const switchKind = (k: Kind) => {
    setKind(k);
    setOpen(false);
    setFormError("");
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
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || "Не удалось опубликовать");
        return;
      }
      setTitle("");
      setDescription("");
      setLink("");
      setOpen(false);
      await load(kind);
    } catch {
      setFormError("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Удалить запись?")) return;
    const res = await fetch("/api/forum", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) await load(kind);
  };

  const current = SECTIONS.find((s) => s.id === kind)!;

  return (
    <div className="fade-in space-y-8">
      {/* Header */}
      <header className="forum-rise relative" style={{ ["--d" as string]: "0ms" }}>
        <p className="label mb-3 text-[#a9d8c0]">Круг · Форум</p>
        <h1 className="forum-title pb-1 text-4xl font-semibold tracking-[-0.04em] md:text-5xl">
          Форум круга
        </h1>
        <span className="forum-rule mt-4 block h-px w-16 bg-gradient-to-r from-[#b8a2ff] to-transparent" />
      </header>

      {/* Section switcher */}
      <div className="forum-rise flex flex-col gap-5 md:flex-row md:items-center md:justify-between" style={{ ["--d" as string]: "90ms" }}>
        <div className="tabs">
          {SECTIONS.map((s) => (
            <button key={s.id} data-active={kind === s.id} onClick={() => switchKind(s.id)} className="tab">
              {s.label}
            </button>
          ))}
        </div>
        {canPost && (
          <button
            onClick={() => setOpen((v) => !v)}
            className={`forum-btn btn rounded-full px-5 py-2.5 text-xs tracking-[0.12em] ${open ? "btn-ghost" : "btn-primary"}`}
          >
            {open ? "Закрыть" : current.action}
          </button>
        )}
      </div>

      {/* Section heading */}
      <div key={kind} className="forum-rise" style={{ ["--d" as string]: "0ms" }}>
        <h2 className="text-2xl font-semibold tracking-[-0.03em]">{current.title}</h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#958ea5]">{current.hint}</p>
      </div>

      {/* Composer */}
      {canPost && (
        <div className="forum-composer" data-open={open} inert={!open}>
        <div>
        <div className="card p-6 md:p-8">
          <div className="grid gap-4">
            <div>
              <label className="label mb-2 block">Название</label>
              <input
                type="text"
                value={title}
                maxLength={120}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={kind === "kfg" ? "Например: Конфиг для стримов" : "Короткий заголовок"}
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
                placeholder="Что внутри, как пользоваться"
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
                <p className="mt-2 text-[11px] leading-relaxed text-[#958ea5]/80">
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
              className="btn btn-primary rounded-full px-6 py-2.5 text-xs tracking-[0.12em]"
            >
              {saving ? "Публикация..." : "Опубликовать"}
            </button>
          </div>
        </div>
        </div>
        </div>
      )}

      {/* Posts */}
      {loading ? (
        <p className="py-16 text-center text-xs text-[#958ea5]">Загрузка...</p>
      ) : error ? (
        <p className="card-quiet p-8 text-center text-sm text-[#e9a4af]">{error}</p>
      ) : posts.length === 0 ? (
        <div className="card-quiet forum-rise flex flex-col items-center px-6 py-16 text-center">
          <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-[#f5f2fb]/10">
            <span className="forum-dot h-2 w-2 rounded-full bg-[#b8a2ff]" />
          </span>
          <p className="forum-rise text-sm text-[#d1c9e0]">Здесь пока тихо</p>
          <p className="mt-1 text-xs text-[#958ea5]">Станьте первым, кто что-то опубликует</p>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {posts.map((p, i) => (
            <li
              key={p.id}
              className="card forum-card forum-rise group flex flex-col p-6"
              style={{ ["--d" as string]: `${Math.min(i, 8) * 70 + 120}ms` }}
            >
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={p.authorUsername} />
                  <div className="min-w-0">
                    <p className="truncate text-xs text-[#d1c9e0]">{p.authorUsername || "—"}</p>
                    <p className="text-[11px] text-[#958ea5]">{fmtDate(p.createdAt)}</p>
                  </div>
                </div>
                {p.canDelete && (
                  <button
                    onClick={() => handleDelete(p.id)}
                    aria-label="Удалить"
                    title="Удалить"
                    className="forum-press flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#958ea5] transition-all duration-300 hover:rotate-90 hover:bg-[#e9a4af]/10 hover:text-[#e9a4af]"
                  >
                    ×
                  </button>
                )}
              </div>

              <h3 className="text-base font-medium leading-snug">{p.title}</h3>
              <p className="mt-2 flex-1 whitespace-pre-wrap text-sm leading-relaxed text-[#958ea5]">{p.description}</p>

              {p.kind === "kfg" && p.link && (
                <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#f5f2fb]/[0.07] pt-4">
                  <span className="min-w-0 truncate text-[11px] text-[#958ea5]">{hostOf(p.link)}</span>
                  <a
                    href={p.link}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="forum-link forum-btn forum-press btn btn-sand inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs"
                  >
                    Открыть
                    <span className="forum-arrow inline-block">↗</span>
                  </a>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
