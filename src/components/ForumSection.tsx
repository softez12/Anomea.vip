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

const KINDS: { id: Kind; label: string; hint: string }[] = [
  { id: "kfg", label: "КФГ", hint: "Конфиги с внешними ссылками на файлы" },
  { id: "media", label: "Медиа", hint: "Публикации медиа-команды" },
  { id: "news", label: "Новости", hint: "Новости от владельца" },
];

const COMPOSER_TEXT: Record<Kind, string> = {
  kfg: "Добавить КФГ",
  media: "Опубликовать в медиа",
  news: "Опубликовать новость",
};

const fmtDate = (s: string) =>
  new Date(s).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });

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

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setLink("");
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
      resetForm();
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

  const current = KINDS.find((k) => k.id === kind)!;

  return (
    <div className="fade-in space-y-6">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="tabs">
          {KINDS.map((k) => (
            <button key={k.id} data-active={kind === k.id} onClick={() => switchKind(k.id)} className="tab">
              {k.label}
            </button>
          ))}
        </div>
        {canPost && (
          <button
            onClick={() => setOpen((v) => !v)}
            className={`btn px-5 py-2.5 text-xs tracking-[0.12em] ${open ? "btn-ghost rounded-full" : "btn-sand rounded-full"}`}
          >
            {open ? "Отменить" : COMPOSER_TEXT[kind]}
          </button>
        )}
      </div>

      <p className="text-xs text-[#8f897d]">{current.hint}</p>

      {open && canPost && (
        <div className="card p-6 md:p-7">
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Название"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              className="field w-full px-4 py-3 text-sm"
            />
            <textarea
              placeholder="Описание"
              value={description}
              maxLength={3000}
              rows={4}
              onChange={(e) => setDescription(e.target.value)}
              className="field w-full resize-y px-4 py-3 text-sm"
            />
            {kind === "kfg" && (
              <div>
                <input
                  type="url"
                  placeholder="https://… ссылка на файловый обменник"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  className="field w-full px-4 py-3 text-sm"
                />
                <p className="mt-2 text-[11px] leading-relaxed text-[#8f897d]/80">
                  Файлы здесь не загружаются. Вставьте ссылку на файл, который уже лежит на любом файловом обменнике.
                </p>
              </div>
            )}
          </div>
          {formError && <p className="mt-3 text-xs text-[#c48b80]">{formError}</p>}
          <div className="mt-5 flex justify-end">
            <button
              onClick={handlePublish}
              disabled={saving}
              className="btn btn-primary px-6 py-3 text-xs uppercase tracking-[0.15em]"
            >
              {saving ? "Публикация..." : "Опубликовать"}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="py-10 text-center text-xs text-[#8f897d]">Загрузка...</p>
      ) : error ? (
        <p className="card-quiet p-8 text-center text-sm text-[#c48b80]">{error}</p>
      ) : posts.length === 0 ? (
        <p className="card-quiet p-10 text-center text-sm text-[#8f897d]">Пока пусто</p>
      ) : (
        <ul className="space-y-3">
          {posts.map((p) => (
            <li key={p.id} className="card-quiet p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[#8f897d]">
                    {p.authorUsername || "—"} · {fmtDate(p.createdAt)}
                  </p>
                  <h3 className="mt-2 text-base font-light">{p.title}</h3>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#8f897d]">{p.description}</p>
                  {p.kind === "kfg" && p.link && (
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <a
                        href={p.link}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="btn btn-sand rounded-full px-4 py-2 text-xs"
                      >
                        Открыть ссылку
                      </a>
                      <span className="text-[11px] text-[#8f897d]/80">Внешний файловый обменник</span>
                    </div>
                  )}
                </div>
                {p.canDelete && (
                  <button
                    onClick={() => handleDelete(p.id)}
                    className="btn btn-ghost shrink-0 rounded-full px-3 py-1.5 text-[11px] hover:text-[#c48b80]"
                  >
                    Удалить
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
