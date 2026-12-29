"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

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

interface Props {
  username: string;
}

export default function AdminClient({ username }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"invites" | "users">("invites");
  const [invites, setInvites] = useState<InviteCode[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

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
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      setUsers(data.users || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tab === "invites") fetchInvites();
    else fetchUsers();
  }, [tab, fetchInvites, fetchUsers]);

  const handleGenerateInvite = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/admin/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: 1 }),
      });
      if (res.ok) {
        await fetchInvites();
      }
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

  return (
    <div className="relative min-h-screen bg-[#080808] text-white overflow-hidden">
      {/* Background glow */}
      <div className="hero-glow pointer-events-none absolute inset-0 z-0" />
      <div className="absolute inset-0 z-0 bg-[#080808]/80" />

      {/* Top nav */}
      <nav className="relative z-10 border-b border-white/8 flex items-center justify-between px-6 py-5 md:px-10">
        <div className="flex items-center gap-6">
          <div className="flex h-10 w-10 items-center justify-center border border-white/40 text-white font-light text-lg"
            style={{ letterSpacing: "0.05em" }}>
            N
          </div>
          <span className="text-white/40 text-[10px] font-light tracking-[0.3em] uppercase">
            Панель администратора
          </span>
        </div>
        <div className="flex items-center gap-6">
          <span className="text-white/60 text-xs font-light tracking-[0.15em]">
            {username}
          </span>
          <button
            onClick={handleLogout}
            className="btn-ghost rounded-full px-5 py-2 text-xs font-light tracking-[0.2em] uppercase"
          >
            Выйти
          </button>
        </div>
      </nav>

      <div className="relative z-10 max-w-4xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="fade-up mb-8">
          <h1
            className="text-white font-extralight text-3xl mb-1"
            style={{ letterSpacing: "0.3em" }}
          >
            АДМИНИСТРАЦИЯ
          </h1>
          <p className="text-white/30 text-xs tracking-[0.15em] uppercase">
            Управление кругом
          </p>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-4 mb-8 fade-up delay-100">
          <div className="border border-white/10 rounded-2xl p-5 bg-white/[0.03]">
            <p className="text-white/35 text-[10px] tracking-[0.2em] uppercase mb-2">
              Всего кодов
            </p>
            <p className="text-white text-3xl font-extralight">{invites.length}</p>
          </div>
          <div className="border border-white/10 rounded-2xl p-5 bg-white/[0.03]">
            <p className="text-white/35 text-[10px] tracking-[0.2em] uppercase mb-2">
              Использовано
            </p>
            <p className="text-white text-3xl font-extralight">
              {invites.filter((i) => i.usedBy).length}
            </p>
          </div>
          <div className="border border-white/10 rounded-2xl p-5 bg-white/[0.03]">
            <p className="text-white/35 text-[10px] tracking-[0.2em] uppercase mb-2">
              Участники
            </p>
            <p className="text-white text-3xl font-extralight">{users.length}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 border-b border-white/10">
          <button
            onClick={() => setTab("invites")}
            className={`px-6 py-3 text-xs font-light tracking-[0.2em] uppercase transition-colors border-b-2 -mb-px ${
              tab === "invites"
                ? "border-white text-white"
                : "border-transparent text-white/30 hover:text-white/60"
            }`}
          >
            Коды приглашений
          </button>
          <button
            onClick={() => setTab("users")}
            className={`px-6 py-3 text-xs font-light tracking-[0.2em] uppercase transition-colors border-b-2 -mb-px ${
              tab === "users"
                ? "border-white text-white"
                : "border-transparent text-white/30 hover:text-white/60"
            }`}
          >
            Участники
          </button>
        </div>

        {/* Invites Tab */}
        {tab === "invites" && (
          <div className="fade-in">
            <div className="flex items-center justify-between mb-5">
              <p className="text-white/40 text-xs tracking-[0.1em]">
                {invites.filter((i) => !i.usedBy).length} доступных кодов
              </p>
              <button
                onClick={handleGenerateInvite}
                disabled={generating}
                className="btn-primary rounded-xl px-6 py-3 text-xs font-light tracking-[0.2em] uppercase flex items-center gap-2"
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
              <div className="text-center py-16 text-white/25 text-xs tracking-[0.2em] uppercase">
                Загрузка...
              </div>
            ) : invites.length === 0 ? (
              <div className="text-center py-16 border border-white/10 rounded-2xl">
                <p className="text-white/25 text-xs tracking-[0.2em] uppercase">
                  Кодов приглашений пока нет
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {invites.map((invite) => (
                  <div
                    key={invite.id}
                    className={`flex items-center justify-between p-4 rounded-2xl border transition-colors ${
                      invite.usedBy
                        ? "border-white/8 bg-white/[0.015] opacity-60"
                        : "border-white/12 bg-white/[0.04] hover:border-white/25"
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          invite.usedBy ? "bg-white/20" : "bg-white/70"
                        }`}
                      />
                      <div>
                        <p className="text-white font-mono text-sm tracking-widest">
                          {invite.code}
                        </p>
                        <p className="text-white/30 text-xs mt-0.5">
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
                          className="text-white/50 hover:text-white text-xs tracking-[0.1em] uppercase transition-colors px-3 py-2 border border-white/15 rounded-xl hover:border-white/35"
                        >
                          {copied === invite.code ? "Скопировано!" : "Копировать"}
                        </button>
                      )}
                      {!invite.usedBy && (
                        <button
                          onClick={() => handleDeleteInvite(invite.id)}
                          className="text-red-400/60 hover:text-red-400 text-xs tracking-[0.1em] uppercase transition-colors px-3 py-2 border border-red-500/15 rounded-xl hover:border-red-400/40"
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
            {loading ? (
              <div className="text-center py-16 text-white/25 text-xs tracking-[0.2em] uppercase">
                Загрузка...
              </div>
            ) : users.length === 0 ? (
              <div className="text-center py-16 border border-white/10 rounded-2xl">
                <p className="text-white/25 text-xs tracking-[0.2em] uppercase">
                  Пока нет участников
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {users.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between p-4 rounded-2xl border border-white/10 bg-white/[0.03] hover:border-white/20 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-11 h-11 rounded-full border border-white/15 flex items-center justify-center bg-white/5 text-white/70 text-sm font-light">
                        {user.username.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-white text-sm font-light">{user.username}</p>
                          {user.isAdmin && (
                            <span className="text-[9px] tracking-[0.2em] uppercase bg-white/10 text-white/60 px-2 py-0.5 rounded-full">
                              Админ
                            </span>
                          )}
                        </div>
                        <p className="text-white/30 text-xs mt-0.5">
                          В кругу с {fmtDate(user.createdAt)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
