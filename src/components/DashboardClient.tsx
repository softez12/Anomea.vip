"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BuySubscriptionModal from "./BuySubscriptionModal";
import { getPlan, formatPrice } from "@/lib/plans";

interface Props {
  username: string;
  isAdmin: boolean;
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

interface SubscriptionInfo {
  plan: string;
  expiresAt: string;
  daysLeft: number;
}

const TAG_STYLES: Record<string, string> = {
  Новое: "bg-violet-500/15 text-violet-300 border-violet-400/30",
  Улучшение: "bg-sky-500/15 text-sky-300 border-sky-400/30",
  Исправление: "bg-amber-500/15 text-amber-300 border-amber-400/30",
  Важное: "bg-rose-500/15 text-rose-300 border-rose-400/30",
};

const fmtDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

function pluralDays(n: number) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "день";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "дня";
  return "дней";
}

export default function DashboardClient({ username, isAdmin }: Props) {
  const router = useRouter();
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [buyOpen, setBuyOpen] = useState(false);
  const [updates, setUpdates] = useState<UpdateEntry[]>([]);
  const [updatesLoading, setUpdatesLoading] = useState(true);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [memberSince, setMemberSince] = useState<string | null>(null);
  const [showAllUpdates, setShowAllUpdates] = useState(false);
  // Captured once on mount so render stays pure.
  const [now] = useState(() => Date.now());

  const hasAccess = isAdmin || Boolean(subscription);

  const fetchData = useCallback(async () => {
    try {
      const [updatesRes, meRes] = await Promise.all([
        fetch("/api/updates"),
        fetch("/api/auth/me"),
      ]);
      if (updatesRes.ok) {
        const data = await updatesRes.json();
        setUpdates(data.updates || []);
      }
      if (meRes.ok) {
        const me = await meRes.json();
        setSubscription(me.subscription || null);
        setMemberSince(me.createdAt || null);
      }
    } catch {
      // best-effort: cabinet still renders without live data
    } finally {
      setUpdatesLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, [fetchData]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const handleDownload = async () => {
    if (!hasAccess) {
      setBuyOpen(true);
      return;
    }
    setDownloading(true);
    setDownloadError("");
    try {
      const res = await fetch("/api/download");
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setDownloadError(data.error || "Не удалось скачать файл");
        if (res.status === 402) {
          await fetchData();
        }
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "anomea-welcome.txt";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      setDownloadError("Ошибка соединения. Попробуйте ещё раз.");
    } finally {
      setDownloading(false);
    }
  };

  const memberDays = memberSince
    ? Math.max(0, Math.floor((now - new Date(memberSince).getTime()) / 86400000))
    : 0;

  const plan = subscription ? getPlan(subscription.plan) : undefined;
  const progress = subscription
    ? Math.min(100, Math.max(4, (subscription.daysLeft / Math.max(1, (plan?.months || 1) * 30)) * 100))
    : 0;

  const visibleUpdates = showAllUpdates ? updates : updates.slice(0, 4);

  // Download button: locked without an active subscription.
  const downloadButton = (
    <button
      onClick={handleDownload}
      disabled={downloading}
      className={`w-full rounded-2xl py-4 text-xs font-medium tracking-[0.25em] uppercase flex items-center justify-center gap-3 transition-all ${
        hasAccess ? "btn-primary" : "bg-white/5 text-white/40 border border-white/15 hover:bg-white/[0.08]"
      }`}
    >
      {downloading ? (
        "Скачивание..."
      ) : hasAccess ? (
        <>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
            <polyline points="7,10 12,15 17,10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          Скачать файл
        </>
      ) : (
        <>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="4" y="11" width="16" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 018 0v4" />
          </svg>
          Скачивание закрыто
        </>
      )}
    </button>
  );

  return (
    <div className="relative min-h-screen w-full bg-[#07070b] text-white overflow-x-hidden">
      {/* Background */}
      <div
        className="absolute inset-0 z-0 opacity-40"
        style={{
          backgroundImage: "url('/images/hero-bg.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div className="hero-glow pointer-events-none absolute inset-0 z-0" />
      <div className="absolute inset-0 z-0 bg-gradient-to-b from-black/70 via-black/80 to-[#07070b]" />
      <div className="orb" style={{ width: 320, height: 320, background: "#7c3aed", top: "-80px", right: "-60px" }} />
      <div className="orb" style={{ width: 260, height: 260, background: "#d946ef", bottom: "10%", left: "-100px", animationDelay: "-4s", opacity: 0.3 }} />

      {/* Top nav */}
      <nav className="sticky top-0 z-20 border-b border-white/10 bg-black/50 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 md:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white font-light text-lg shadow-lg shadow-violet-500/40">
              A
            </div>
            <div className="hidden sm:block">
              <p className="text-white text-sm font-light tracking-[0.2em] uppercase leading-none">anomea.vip</p>
              <p className="text-white/35 text-[10px] tracking-[0.25em] uppercase mt-1">Личный кабинет</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {hasAccess ? (
              <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-[10px] tracking-[0.15em] uppercase text-emerald-300">
                <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {isAdmin ? "Администратор" : `Подписка · ${subscription?.daysLeft ?? 0} дн.`}
              </span>
            ) : (
              <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-[10px] tracking-[0.15em] uppercase text-amber-300">
                Нет подписки
              </span>
            )}
            {isAdmin && (
              <Link
                href="/admin"
                className="btn-ghost hidden sm:inline-flex rounded-full px-4 py-2.5 text-[11px] font-light tracking-[0.2em] uppercase"
              >
                Админ-панель
              </Link>
            )}
            {!isAdmin && !hasAccess && (
              <button
                onClick={() => setBuyOpen(true)}
                className="btn-gradient rounded-full px-5 py-2.5 text-[11px] font-medium tracking-[0.2em] uppercase"
              >
                Купить подписку
              </button>
            )}
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-violet-500/40 to-fuchsia-500/40 border border-white/20 text-sm font-light">
                {username.charAt(0).toUpperCase()}
              </div>
              <button
                onClick={handleLogout}
                className="btn-ghost rounded-full px-4 py-2 text-[11px] font-light tracking-[0.2em] uppercase"
              >
                Выйти
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="relative z-10 mx-auto max-w-6xl px-5 md:px-8 py-10">
        {/* Profile hero */}
        <section className="glass-card fade-up rounded-3xl p-7 md:p-10 mb-6 relative overflow-hidden">
          <div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-violet-600/20 blur-3xl pointer-events-none" />
          <div className="relative flex flex-col md:flex-row md:items-center gap-7">
            <div className="relative shrink-0">
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 blur-lg opacity-60" />
              <div className="relative h-24 w-24 rounded-full border border-white/25 bg-gradient-to-br from-violet-600/60 to-fuchsia-600/40 flex items-center justify-center">
                <span className="text-white text-4xl font-extralight">{username.charAt(0).toUpperCase()}</span>
              </div>
              <span
                className={`absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#0c0c14] ${
                  hasAccess ? "bg-emerald-500" : "bg-amber-500"
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-white" />
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-violet-300/80 text-[10px] tracking-[0.35em] uppercase mb-2">
                {isAdmin ? "Администратор круга" : "Личный кабинет · Член круга"}
              </p>
              <h1 className="text-3xl md:text-4xl font-extralight tracking-[0.12em] uppercase truncate">{username}</h1>
              <p className="text-white/45 text-sm font-light mt-2">
                {memberSince ? `В круге с ${fmtDate(memberSince)}` : "Добро пожаловать в круг"}
                {memberDays > 0 && ` · ${memberDays} ${pluralDays(memberDays)} с нами`}
              </p>
              <div className="flex flex-wrap gap-2 mt-4">
                <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] tracking-[0.15em] uppercase text-white/70">
                  Статус: активный
                </span>
                <span
                  className={`rounded-full border px-3 py-1 text-[10px] tracking-[0.15em] uppercase ${
                    hasAccess
                      ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                      : "border-amber-400/30 bg-amber-500/10 text-amber-300"
                  }`}
                >
                  {hasAccess ? "Доступ: полный" : "Доступ: ограничен"}
                </span>
                {subscription && (
                  <span className="rounded-full border border-violet-400/40 bg-violet-500/15 px-3 py-1 text-[10px] tracking-[0.15em] uppercase text-violet-200">
                    {plan ? plan.name : subscription.plan}
                  </span>
                )}
              </div>
            </div>
            <div className="shrink-0 flex flex-col gap-3 w-full md:w-60">
              {downloadButton}
              {!isAdmin && (
                <button
                  onClick={() => setBuyOpen(true)}
                  className="btn-gradient w-full rounded-2xl py-4 text-xs font-medium tracking-[0.25em] uppercase"
                >
                  {subscription ? "Продлить подписку" : "Купить подписку"}
                </button>
              )}
            </div>
          </div>
          {downloadError && <p className="relative text-red-400 text-xs mt-4">{downloadError}</p>}
        </section>

        {/* Stats row */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6 fade-up delay-100">
          <div className="glass-card card-hover rounded-2xl p-5">
            <p className="text-white/35 text-[10px] tracking-[0.2em] uppercase mb-2">Дней в круге</p>
            <p className="text-white text-3xl font-extralight">{memberDays}</p>
            <p className="text-white/30 text-[11px] mt-1 font-light">с момента регистрации</p>
          </div>
          <div className="glass-card card-hover rounded-2xl p-5">
            <p className="text-white/35 text-[10px] tracking-[0.2em] uppercase mb-2">Обновлений</p>
            <p className="text-white text-3xl font-extralight">{updates.length}</p>
            <p className="text-white/30 text-[11px] mt-1 font-light">в апдейт-логе</p>
          </div>
          <div className="glass-card card-hover rounded-2xl p-5">
            <p className="text-white/35 text-[10px] tracking-[0.2em] uppercase mb-2">Подписка</p>
            <p className="text-white text-3xl font-extralight">{isAdmin ? "∞" : subscription ? subscription.daysLeft : "—"}</p>
            <p className="text-white/30 text-[11px] mt-1 font-light">
              {isAdmin ? "безлимитный доступ" : subscription ? `${pluralDays(subscription.daysLeft)} осталось` : "не оформлена"}
            </p>
          </div>
          <div className="glass-card card-hover rounded-2xl p-5">
            <p className="text-white/35 text-[10px] tracking-[0.2em] uppercase mb-2">Статус</p>
            <p className="text-white text-lg font-light flex items-center gap-2 mt-1">
              <span className={`pulse-dot h-2 w-2 rounded-full ${hasAccess ? "bg-emerald-400" : "bg-amber-400"}`} />
              {isAdmin ? "Админ" : subscription ? "Premium" : "Участник"}
            </p>
            <p className="text-white/30 text-[11px] mt-1 font-light">
              {hasAccess ? "полный доступ" : "базовый доступ"}
            </p>
          </div>
        </section>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left: subscription + updates */}
          <div className="lg:col-span-2 space-y-6">
            {/* Subscription card */}
            <section className="glass-card fade-up delay-200 rounded-3xl p-7 md:p-8 relative overflow-hidden">
              <div className="absolute top-0 right-0 h-40 w-40 rounded-full bg-fuchsia-600/15 blur-3xl pointer-events-none" />
              <div className="relative">
                <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
                  <div>
                    <p className="text-violet-300/80 text-[10px] tracking-[0.35em] uppercase mb-1.5">Подписка</p>
                    <h2 className="text-white text-xl font-extralight tracking-[0.15em] uppercase">
                      {isAdmin ? "Доступ администратора" : subscription ? "Ваш тариф" : "Нет активной подписки"}
                    </h2>
                  </div>
                  {!isAdmin && (
                    <button
                      onClick={() => setBuyOpen(true)}
                      className="btn-gradient rounded-xl px-5 py-3 text-[11px] font-medium tracking-[0.2em] uppercase"
                    >
                      {subscription ? "Продлить" : "Купить подписку"}
                    </button>
                  )}
                </div>

                {isAdmin ? (
                  <p className="text-white/50 text-sm font-light">
                    Вам доступны все материалы без подписки. Тарифы участникам выдаются в админ-панели.
                  </p>
                ) : subscription ? (
                  <>
                    <div className="flex items-end justify-between flex-wrap gap-2 mb-3">
                      <p className="text-white text-2xl font-extralight">{plan ? plan.name : subscription.plan}</p>
                      <p className="text-white/45 text-sm font-light">
                        до {fmtDate(subscription.expiresAt)} · осталось {subscription.daysLeft} {pluralDays(subscription.daysLeft)}
                      </p>
                    </div>
                    <div className="h-2.5 rounded-full bg-white/10 overflow-hidden mb-5">
                      <div className="progress-shine h-full rounded-full transition-all duration-700" style={{ width: `${progress}%` }} />
                    </div>
                    <div className="grid sm:grid-cols-3 gap-3">
                      {["Доступ ко всем материалам", "Скачивание файлов", "Закрытые рассылки"].map((f) => (
                        <div key={f} className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 flex items-center gap-2">
                          <span className="text-emerald-300 text-sm">✓</span>
                          <span className="text-white/65 text-xs font-light">{f}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-6 text-center">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/5">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="1.8">
                        <rect x="4" y="11" width="16" height="10" rx="2" />
                        <path d="M8 11V7a4 4 0 018 0v4" />
                      </svg>
                    </div>
                    <p className="text-white/60 text-sm font-light mb-1">
                      Скачивание материалов откроется после оформления подписки
                    </p>
                    <p className="text-white/30 text-xs font-light mb-5">
                      Тарифы от {formatPrice(299)} · активация сразу после оплаты
                    </p>
                    <button
                      onClick={() => setBuyOpen(true)}
                      className="btn-gradient rounded-xl px-8 py-3.5 text-xs font-medium tracking-[0.25em] uppercase"
                    >
                      Купить подписку
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Update log */}
            <section className="glass-card fade-up delay-300 rounded-3xl p-7 md:p-8">
              <div className="flex items-center justify-between mb-7">
                <div>
                  <p className="text-violet-300/80 text-[10px] tracking-[0.35em] uppercase mb-1.5">Апдейт-лог</p>
                  <h2 className="text-white text-xl font-extralight tracking-[0.15em] uppercase">Что нового в круге</h2>
                </div>
                <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[10px] tracking-[0.15em] uppercase text-white/60">
                  {updates.length} записей
                </span>
              </div>

              {updatesLoading ? (
                <div className="space-y-4">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="animate-pulse rounded-2xl bg-white/5 h-24" />
                  ))}
                </div>
              ) : updates.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-10 text-center">
                  <p className="text-white/40 text-sm font-light">Пока нет обновлений</p>
                  <p className="text-white/25 text-xs font-light mt-1">Новые записи появятся здесь</p>
                </div>
              ) : (
                <>
                  <div className="relative">
                    <div className="absolute left-[7px] top-2 bottom-2 w-px bg-gradient-to-b from-violet-500/50 via-white/10 to-transparent" />
                    <div className="space-y-6">
                      {visibleUpdates.map((u, idx) => (
                        <article key={u.id} className="relative pl-8 fade-in" style={{ animationDelay: `${idx * 0.08}s` }}>
                          <span className="absolute left-0 top-1.5 h-[15px] w-[15px] rounded-full border-2 border-violet-400 bg-[#0c0c14] shadow-[0_0_12px_rgba(139,92,246,0.6)]" />
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            {u.version && (
                              <span className="rounded-full bg-white text-black px-2.5 py-0.5 text-[10px] font-medium tracking-[0.1em]">
                                {u.version}
                              </span>
                            )}
                            <span className={`rounded-full border px-2.5 py-0.5 text-[10px] tracking-[0.1em] uppercase ${TAG_STYLES[u.tag] || TAG_STYLES["Новое"]}`}>
                              {u.tag}
                            </span>
                            <span className="text-white/30 text-[11px] font-light">
                              {fmtDate(u.createdAt)}
                              {u.authorUsername ? ` · ${u.authorUsername}` : ""}
                            </span>
                          </div>
                          <h3 className="text-white text-base font-light mb-1.5">{u.title}</h3>
                          <p className="text-white/50 text-sm font-light leading-relaxed whitespace-pre-wrap">{u.description}</p>
                        </article>
                      ))}
                    </div>
                  </div>
                  {updates.length > 4 && (
                    <button
                      onClick={() => setShowAllUpdates((v) => !v)}
                      className="btn-ghost w-full rounded-xl py-3.5 mt-7 text-[11px] font-light tracking-[0.25em] uppercase"
                    >
                      {showAllUpdates ? "Свернуть" : `Показать все (${updates.length})`}
                    </button>
                  )}
                </>
              )}
            </section>
          </div>

          {/* Right column */}
          <div className="space-y-6">
            <section className="glass-card fade-up delay-200 rounded-3xl p-7 border-shine">
              <p className="text-violet-300/80 text-[10px] tracking-[0.35em] uppercase mb-2">Материалы</p>
              <h2 className="text-white text-xl font-extralight tracking-[0.12em] uppercase mb-3">Скачать файл</h2>
              <p className="text-white/45 text-sm font-light leading-relaxed mb-6">
                {hasAccess
                  ? "Исключительные материалы для участников круга — доступны в любой момент."
                  : "Материалы круга доступны только участникам с активной подпиской."}
              </p>
              {downloadButton}
              {!hasAccess && (
                <p className="text-white/30 text-[11px] text-center mt-3 font-light">
                  Оформите подписку, чтобы открыть загрузку
                </p>
              )}
            </section>

            <section className="glass-card fade-up delay-300 rounded-3xl p-7">
              <p className="text-violet-300/80 text-[10px] tracking-[0.35em] uppercase mb-2">Преимущества</p>
              <h2 className="text-white text-xl font-extralight tracking-[0.12em] uppercase mb-5">Что даёт круг</h2>
              <ul className="space-y-4">
                {[
                  { t: "Люди", d: "Закрытое сообщество без лишнего шума" },
                  { t: "Идеи", d: "Материалы и разборы только для своих" },
                  { t: "Возможности", d: "Ранний доступ к новинкам и анонсам" },
                  { t: "Обновления", d: "Лента изменений — вы всегда в курсе" },
                ].map((item) => (
                  <li key={item.t} className="flex gap-3.5">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600/30 to-fuchsia-600/30 border border-violet-400/25 text-violet-200 text-xs font-light">
                      {item.t.charAt(0)}
                    </span>
                    <span>
                      <span className="block text-white text-sm font-light">{item.t}</span>
                      <span className="block text-white/40 text-xs font-light mt-0.5 leading-relaxed">{item.d}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="glass-card fade-up delay-400 rounded-3xl p-7">
              <p className="text-white/70 text-sm font-light leading-relaxed italic">
                «Ближе к кругу — ближе к возможностям. Мы рядом, пока вы в круге.»
              </p>
              <p className="text-white/30 text-[11px] tracking-[0.2em] uppercase mt-4">— anomea.vip</p>
            </section>
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-white/10 mt-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 md:px-8 py-6">
          <span className="text-white/25 text-[10px] tracking-[0.25em] uppercase font-light">Люди · Идеи · Возможности</span>
          <span className="text-white/25 text-[10px] tracking-[0.25em] uppercase font-light">Только по приглашению</span>
        </div>
      </footer>

      <BuySubscriptionModal
        open={buyOpen}
        onClose={() => setBuyOpen(false)}
        onSuccess={() => {
          fetchData();
          router.refresh();
        }}
      />
    </div>
  );
}
