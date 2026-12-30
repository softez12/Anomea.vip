"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getPlan, formatPrice, PLANS } from "@/lib/plans";

interface InviteCode {
  id: string;
  code: string;
  usedBy: string | null;
  usedAt: string | null;
  createdAt: string;
  usedByUsername: string | null;
}

interface User {
  id: string;
  username: string;
  isAdmin: boolean;
  createdAt: string;
}

interface UpdateEntry {
  id: string;
  title: string;
  description: string;
  version: string | null;
  tag: string;
  createdAt: string;
  authorUsername: string | null;
}

interface SubscriptionRow {
  id: string;
  userId: string;
  username: string | null;
  plan: string;
  price: number;
  status: string;
  expiresAt: string;
  createdAt: string;
  isActive: boolean;
}

interface Props {
  username: string;
}

type Tab = "invites" | "users" | "updates" | "subscriptions";

const TABS: { id: Tab; label: string }[] = [
  { id: "invites", label: "Приглашения" },
  { id: "users", label: "Участники" },
  { id: "updates", label: "Апдейт-лог" },
  { id: "subscriptions", label: "Подписки" },
];

export default function AdminClient({ username }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("invites");
  const [invites, setInvites] = useState<InviteCode[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [updates, setUpdates] = useState<UpdateEntry[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [grantPlan, setGrantPlan] = useState<Record<string, string>>({});
  const [grantingUser, setGrantingUser] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  // Update-log form state
  const [updTitle, setUpdTitle] = useState("");
  const [updDescription, setUpdDescription] = useState("");
  const [updVersion, setUpdVersion] = useState("");
  const [updTag, setUpdTag] = useState("Новое");
  const [updError, setUpdError] = useState("");
  const [updSaving, setUpdSaving] = useState(false);
  const [updSuccess, setUpdSuccess] = useState("");

  const fetchInvites = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/invites");
      const data = await res.json();
      setInvites(data.codes || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, subsRes] = await Promise.all([
        fetch("/api/admin/users"),
        fetch("/api/admin/subscriptions"),
      ]);
      const data = await usersRes.json();
      setUsers(data.users || []);
      if (subsRes.ok) {
        const subData = await subsRes.json();
        setSubscriptions(subData.subscriptions || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Users with an active subscription right now.
  const activeSubByUser = new Map<string, SubscriptionRow>();
  for (const s of subscriptions) {
    if (s.isActive && !activeSubByUser.has(s.userId)) activeSubByUser.set(s.userId, s);
  }

  const fetchUpdates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/updates");
      const data = await res.json();
      setUpdates(data.updates || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchSubscriptions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/subscriptions");
      const data = await res.json();
      setSubscriptions(data.subscriptions || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tab === "invites") fetchInvites();
    else if (tab === "users") fetchUsers();
    else if (tab === "updates") fetchUpdates();
    else fetchSubscriptions();
  }, [tab, fetchInvites, fetchUsers, fetchUpdates, fetchSubscriptions]);

  const handleGenerateInvite = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/admin/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: 1 }),
      });
      if (res.ok) await fetchInvites();
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteInvite = async (id: string) => {
    await fetch("/api/admin/invites", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await fetchInvites();
  };

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleAddUpdate = async () => {
    setUpdError("");
    setUpdSuccess("");
    if (!updTitle.trim() || !updDescription.trim()) {
      setUpdError("Заполните заголовок и описание");
      return;
    }
    setUpdSaving(true);
    try {
      const res = await fetch("/api/updates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: updTitle.trim(),
          description: updDescription.trim(),
          version: updVersion.trim() || undefined,
          tag: updTag,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUpdError(data.error || "Не удалось добавить запись");
        return;
      }
      setUpdTitle("");
      setUpdDescription("");
      setUpdVersion("");
      setUpdSuccess("Запись добавлена в апдейт-лог ✓");
      await fetchUpdates();
    } catch {
      setUpdError("Ошибка соединения. Попробуйте ещё раз.");
    } finally {
      setUpdSaving(false);
    }
  };

  const handleGrant = async (userId: string) => {
    const planId = grantPlan[userId] || "month";
    setActionError("");
    setGrantingUser(userId);
    try {
      const res = await fetch("/api/admin/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, planId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Не удалось выдать подписку");
        return;
      }
      await fetchUsers();
    } catch {
      setActionError("Ошибка соединения. Попробуйте ещё раз.");
    } finally {
      setGrantingUser(null);
    }
  };

  const handleRevoke = async (userId: string) => {
    setActionError("");
    const res = await fetch("/api/admin/subscriptions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    if (!res.ok) {
      setActionError("Не удалось забрать подписку");
      return;
    }
    await fetchUsers();
  };

  const handleDeleteUpdate = async (id: string) => {
    await fetch("/api/updates", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await fetchUpdates();
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const fmtDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString("ru-RU", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  const activeSubs = subscriptions.filter((s) => s.isActive).length;
  const revenue = subscriptions.reduce((sum, s) => sum + (s.price || 0), 0);

  return (
    <div className="relative min-h-screen bg-[#07070b] text-white overflow-x-hidden">
      <div className="hero-glow pointer-events-none absolute inset-0 z-0" />
      <div className="orb" style={{ width: 300, height: 300, background: "#7c3aed", top: "-100px", right: "-80px", opacity: 0.35 }} />

      {/* Top nav — separate admin area */}
      <nav className="sticky top-0 z-20 border-b border-white/10 bg-black/50 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 md:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white font-light text-lg shadow-lg shadow-violet-500/40">
              A
            </div>
            <div className="hidden sm:block">
              <p className="text-white text-sm font-light tracking-[0.2em] uppercase leading-none">anomea.vip</p>
              <p className="text-violet-300/80 text-[10px] tracking-[0.25em] uppercase mt-1">Админ-панель · ShowYT</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-1.5 text-[10px] tracking-[0.15em] uppercase text-violet-200">
              <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-violet-300" />
              {username}
            </span>
            <Link
              href="/dashboard"
              className="btn-ghost rounded-full px-5 py-2.5 text-[11px] font-light tracking-[0.2em] uppercase"
            >
              Личный кабинет
            </Link>
            <button
              onClick={handleLogout}
              className="btn-ghost rounded-full px-5 py-2.5 text-[11px] font-light tracking-[0.2em] uppercase"
            >
              Выйти
            </button>
          </div>
        </div>
      </nav>

      <div className="relative z-10 mx-auto max-w-6xl px-5 md:px-8 py-10">
        {/* Header */}
        <div className="fade-up mb-8">
          <p className="text-violet-300/80 text-[10px] tracking-[0.35em] uppercase mb-2">
            Отдельная вкладка · только для ShowYT
          </p>
          <h1 className="text-white font-extralight text-3xl md:text-4xl tracking-[0.25em] uppercase">
            Администрация
          </h1>
          <p className="text-white/35 text-sm font-light mt-2 tracking-[0.1em]">
            Управление кругом: приглашения, участники, апдейт-лог и подписки
          </p>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8 fade-up delay-100">
          <div className="glass-card card-hover rounded-2xl p-5">
            <p className="text-white/35 text-[10px] tracking-[0.2em] uppercase mb-2">Участники</p>
            <p className="text-white text-3xl font-extralight">{users.length}</p>
          </div>
          <div className="glass-card card-hover rounded-2xl p-5">
            <p className="text-white/35 text-[10px] tracking-[0.2em] uppercase mb-2">Коды приглашений</p>
            <p className="text-white text-3xl font-extralight">{invites.length}</p>
            <p className="text-white/30 text-[11px] mt-1 font-light">
              {invites.filter((i) => !i.usedBy).length} свободных
            </p>
          </div>
          <div className="glass-card card-hover rounded-2xl p-5">
            <p className="text-white/35 text-[10px] tracking-[0.2em] uppercase mb-2">Активные подписки</p>
            <p className="text-white text-3xl font-extralight">{activeSubs}</p>
            <p className="text-white/30 text-[11px] mt-1 font-light">выручка: {formatPrice(revenue)}</p>
          </div>
          <div className="glass-card card-hover rounded-2xl p-5">
            <p className="text-white/35 text-[10px] tracking-[0.2em] uppercase mb-2">Записей в логе</p>
            <p className="text-white text-3xl font-extralight">{updates.length}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-7 border-b border-white/10 overflow-x-auto fade-up delay-200">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`whitespace-nowrap px-5 md:px-6 py-3.5 text-[11px] font-light tracking-[0.2em] uppercase transition-colors border-b-2 -mb-px ${
                tab === t.id
                  ? "border-violet-400 text-white"
                  : "border-transparent text-white/30 hover:text-white/60"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Invites Tab */}
        {tab === "invites" && (
          <div className="fade-in">
            <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
              <p className="text-white/40 text-xs tracking-[0.1em] font-light">
                {invites.filter((i) => !i.usedBy).length} доступных кодов
              </p>
              <button
                onClick={handleGenerateInvite}
                disabled={generating}
                className="btn-gradient rounded-xl px-6 py-3 text-[11px] font-medium tracking-[0.2em] uppercase flex items-center gap-2"
              >
                {generating ? (
                  "Создание..."
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    Создать код
                  </>
                )}
              </button>
            </div>

            {loading ? (
              <div className="text-center py-16 text-white/25 text-xs tracking-[0.2em] uppercase">Загрузка...</div>
            ) : invites.length === 0 ? (
              <div className="text-center py-16 border border-white/10 rounded-2xl">
                <p className="text-white/25 text-xs tracking-[0.2em] uppercase">Кодов приглашений пока нет</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {invites.map((invite) => (
                  <div
                    key={invite.id}
                    className={`flex items-center justify-between gap-3 p-4 rounded-2xl border transition-colors ${
                      invite.usedBy
                        ? "border-white/8 bg-white/[0.015] opacity-60"
                        : "border-white/12 bg-white/[0.04] hover:border-violet-400/40"
                    }`}
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          invite.usedBy ? "bg-white/20" : "bg-emerald-400 pulse-dot"
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-white font-mono text-sm tracking-widest truncate">{invite.code}</p>
                        <p className="text-white/30 text-xs mt-0.5 font-light">
                          {invite.usedBy
                            ? `Использован: ${invite.usedByUsername || "неизвестно"}${invite.usedAt ? " · " + fmtDate(invite.usedAt) : ""}`
                            : `Создан ${fmtDate(invite.createdAt)}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {!invite.usedBy && (
                        <button
                          onClick={() => handleCopy(invite.code)}
                          className="text-white/50 hover:text-white text-[11px] tracking-[0.1em] uppercase transition-colors px-3 py-2 border border-white/15 rounded-xl hover:border-violet-400/50"
                        >
                          {copied === invite.code ? "Скопировано!" : "Копировать"}
                        </button>
                      )}
                      {!invite.usedBy && (
                        <button
                          onClick={() => handleDeleteInvite(invite.id)}
                          className="text-red-400/60 hover:text-red-400 text-[11px] tracking-[0.1em] uppercase transition-colors px-3 py-2 border border-red-500/15 rounded-xl hover:border-red-400/40"
                        >
                          Удалить
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Users Tab */}
        {tab === "users" && (
          <div className="fade-in">
            {actionError && <p className="text-red-400 text-xs mb-4">{actionError}</p>}
            {loading ? (
              <div className="text-center py-16 text-white/25 text-xs tracking-[0.2em] uppercase">Загрузка...</div>
            ) : users.length === 0 ? (
              <div className="text-center py-16 border border-white/10 rounded-2xl">
                <p className="text-white/25 text-xs tracking-[0.2em] uppercase">Пока нет участников</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {users.map((user) => {
                  const active = activeSubByUser.get(user.id);
                  return (
                    <div
                      key={user.id}
                      className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-2xl border border-white/10 bg-white/[0.03] hover:border-violet-400/40 transition-colors"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-11 h-11 rounded-full border border-white/15 flex items-center justify-center bg-gradient-to-br from-violet-600/30 to-fuchsia-600/30 text-white/80 text-sm font-light shrink-0">
                          {user.username.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-white text-sm font-light">{user.username}</p>
                            {user.isAdmin && (
                              <span className="text-[9px] tracking-[0.2em] uppercase bg-violet-500/20 text-violet-200 border border-violet-400/30 px-2 py-0.5 rounded-full">
                                Админ
                              </span>
                            )}
                            {active ? (
                              <span className="text-[9px] tracking-[0.2em] uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 px-2 py-0.5 rounded-full">
                                Подписка до {fmtDate(active.expiresAt)}
                              </span>
                            ) : (
                              <span className="text-[9px] tracking-[0.2em] uppercase bg-white/5 text-white/40 border border-white/15 px-2 py-0.5 rounded-full">
                                Без подписки
                              </span>
                            )}
                          </div>
                          <p className="text-white/30 text-xs mt-0.5 font-light">В кругу с {fmtDate(user.createdAt)}</p>
                        </div>
                      </div>
                      {!user.isAdmin && (
                        <div className="flex items-center gap-2 shrink-0">
                          {active ? (
                            <button
                              onClick={() => handleRevoke(user.id)}
                              className="text-red-400/70 hover:text-red-400 text-[11px] tracking-[0.1em] uppercase px-3 py-2.5 border border-red-500/20 rounded-xl hover:border-red-400/40 transition-colors"
                            >
                              Забрать
                            </button>
                          ) : (
                            <>
                              <select
                                value={grantPlan[user.id] || "month"}
                                onChange={(e) => setGrantPlan({ ...grantPlan, [user.id]: e.target.value })}
                                className="input-dark rounded-xl px-3 py-2.5 text-xs"
                              >
                                {PLANS.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name}
                                  </option>
                                ))}
                              </select>
                              <button
                                onClick={() => handleGrant(user.id)}
                                disabled={grantingUser === user.id}
                                className="btn-gradient rounded-xl px-4 py-2.5 text-[11px] font-medium tracking-[0.15em] uppercase"
                              >
                                {grantingUser === user.id ? "..." : "Выдать"}
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Updates Tab — only ShowYT can add */}
        {tab === "updates" && (
          <div className="fade-in">
            <div className="grid lg:grid-cols-5 gap-6">
              {/* Add form */}
              <div className="lg:col-span-2">
                <div className="glass-card rounded-3xl p-6 md:p-7 border-shine sticky top-24">
                  <p className="text-violet-300/80 text-[10px] tracking-[0.35em] uppercase mb-2">Новая запись</p>
                  <h2 className="text-white text-lg font-extralight tracking-[0.12em] uppercase mb-5">
                    Добавить в апдейт-лог
                  </h2>
                  <div className="space-y-3">
                    <input
                      type="text"
                      placeholder="Заголовок *"
                      value={updTitle}
                      onChange={(e) => setUpdTitle(e.target.value)}
                      maxLength={120}
                      className="input-dark w-full rounded-xl px-4 py-3.5 text-sm"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        placeholder="Версия (напр. v2.2)"
                        value={updVersion}
                        onChange={(e) => setUpdVersion(e.target.value)}
                        maxLength={20}
                        className="input-dark w-full rounded-xl px-4 py-3.5 text-sm"
                      />
                      <select
                        value={updTag}
                        onChange={(e) => setUpdTag(e.target.value)}
                        className="input-dark w-full rounded-xl px-4 py-3.5 text-sm"
                      >
                        <option value="Новое">Новое</option>
                        <option value="Улучшение">Улучшение</option>
                        <option value="Исправление">Исправление</option>
                        <option value="Важное">Важное</option>
                      </select>
                    </div>
                    <textarea
                      placeholder="Описание обновления *"
                      value={updDescription}
                      onChange={(e) => setUpdDescription(e.target.value)}
                      maxLength={2000}
                      rows={5}
                      className="input-dark w-full rounded-xl px-4 py-3.5 text-sm resize-y"
                    />
                    {updError && <p className="text-red-400 text-xs">{updError}</p>}
                    {updSuccess && <p className="text-emerald-300 text-xs">{updSuccess}</p>}
                    <button
                      onClick={handleAddUpdate}
                      disabled={updSaving}
                      className="btn-gradient w-full rounded-xl py-4 text-[11px] font-medium tracking-[0.25em] uppercase"
                    >
                      {updSaving ? "Добавление..." : "Опубликовать"}
                    </button>
                    <p className="text-white/25 text-[10px] font-light text-center">
                      Запись сразу появится в личных кабинетах всех участников
                    </p>
                  </div>
                </div>
              </div>

              {/* List */}
              <div className="lg:col-span-3">
                {loading ? (
                  <div className="text-center py-16 text-white/25 text-xs tracking-[0.2em] uppercase">Загрузка...</div>
                ) : updates.length === 0 ? (
                  <div className="text-center py-16 border border-white/10 rounded-2xl">
                    <p className="text-white/25 text-xs tracking-[0.2em] uppercase">Записей пока нет</p>
                    <p className="text-white/20 text-xs font-light mt-2">Добавьте первую запись в форме слева</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {updates.map((u) => (
                      <div
                        key={u.id}
                        className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 hover:border-violet-400/40 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-2">
                              {u.version && (
                                <span className="rounded-full bg-white text-black px-2.5 py-0.5 text-[10px] font-medium tracking-[0.1em]">
                                  {u.version}
                                </span>
                              )}
                              <span className="rounded-full border border-violet-400/30 bg-violet-500/15 px-2.5 py-0.5 text-[10px] tracking-[0.1em] uppercase text-violet-200">
                                {u.tag}
                              </span>
                              <span className="text-white/30 text-[11px] font-light">{fmtDate(u.createdAt)}</span>
                            </div>
                            <h3 className="text-white text-base font-light">{u.title}</h3>
                            <p className="text-white/50 text-sm font-light leading-relaxed mt-1.5 whitespace-pre-wrap">
                              {u.description}
                            </p>
                          </div>
                          <button
                            onClick={() => handleDeleteUpdate(u.id)}
                            className="shrink-0 text-red-400/60 hover:text-red-400 text-[11px] tracking-[0.1em] uppercase transition-colors px-3 py-2 border border-red-500/15 rounded-xl hover:border-red-400/40"
                          >
                            Удалить
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Subscriptions Tab */}
        {tab === "subscriptions" && (
          <div className="fade-in">
            {loading ? (
              <div className="text-center py-16 text-white/25 text-xs tracking-[0.2em] uppercase">Загрузка...</div>
            ) : subscriptions.length === 0 ? (
              <div className="text-center py-16 border border-white/10 rounded-2xl">
                <p className="text-white/25 text-xs tracking-[0.2em] uppercase">Покупок пока нет</p>
                <p className="text-white/20 text-xs font-light mt-2">Когда участники начнут покупать подписку — они появятся здесь</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {subscriptions.map((s) => {
                  const plan = getPlan(s.plan);
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-white/10 bg-white/[0.03] hover:border-violet-400/40 transition-colors"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-11 h-11 rounded-full border border-white/15 flex items-center justify-center bg-gradient-to-br from-violet-600/30 to-fuchsia-600/30 text-white/80 text-sm font-light shrink-0">
                          {(s.username || "?").charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-white text-sm font-light">{s.username || "Неизвестно"}</p>
                            {s.status === "granted" && (
                              <span className="text-[9px] tracking-[0.2em] uppercase px-2 py-0.5 rounded-full border bg-violet-500/15 text-violet-200 border-violet-400/30">
                                Выдана админом
                              </span>
                            )}
                            <span
                              className={`text-[9px] tracking-[0.2em] uppercase px-2 py-0.5 rounded-full border ${
                                s.isActive
                                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                                  : "bg-white/5 text-white/40 border-white/15"
                              }`}
                            >
                              {s.isActive ? "Активна" : "Истекла"}
                            </span>
                          </div>
                          <p className="text-white/30 text-xs mt-0.5 font-light">
                            {plan ? plan.name : s.plan} · куплена {fmtDate(s.createdAt)} · до {fmtDate(s.expiresAt)}
                          </p>
                        </div>
                      </div>
                      <p className="text-white text-base font-extralight shrink-0">{formatPrice(s.price)}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <footer className="relative z-10 border-t border-white/10 mt-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 md:px-8 py-6">
          <span className="text-white/25 text-[10px] tracking-[0.25em] uppercase font-light">anomea.vip · Администрация</span>
          <span className="text-white/25 text-[10px] tracking-[0.25em] uppercase font-light">Доступ только для ShowYT</span>
        </div>
      </footer>
    </div>
  );
}
