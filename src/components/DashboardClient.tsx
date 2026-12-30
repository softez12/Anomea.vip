"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BuySubscriptionModal from "./BuySubscriptionModal";
import ForumSection from "./ForumSection";
import { getPlan, formatPrice, PLANS } from "@/lib/plans";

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

type Section = "overview" | "materials" | "subscription" | "updates" | "forum";

const SECTIONS: { id: Section; label: string }[] = [
  { id: "overview", label: "Обзор" },
  { id: "materials", label: "Материалы" },
  { id: "subscription", label: "Подписка" },
  { id: "updates", label: "Апдейт-лог" },
  { id: "forum", label: "Форум" },
];

const ROLE_LABEL: Record<string, string> = {
  owner: "Овнер",
  member: "Участник",
  media: "Медиа",
  beta: "Бета тестер",
};

const fmtDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });

function pluralDays(n: number) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "день";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "дня";
  return "дней";
}

export default function DashboardClient({ username, isAdmin }: Props) {
  const router = useRouter();
  const [section, setSection] = useState<Section>("overview");
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [buyOpen, setBuyOpen] = useState(false);
  const [updates, setUpdates] = useState<UpdateEntry[]>([]);
  const [updatesLoading, setUpdatesLoading] = useState(true);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [memberSince, setMemberSince] = useState<string | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [showAllUpdates, setShowAllUpdates] = useState(false);
  const [now] = useState(() => Date.now());

  const hasAccess = isAdmin || Boolean(subscription);
  const plan = subscription ? getPlan(subscription.plan) : undefined;
  const memberDays = memberSince
    ? Math.max(0, Math.floor((now - new Date(memberSince).getTime()) / 86400000))
    : 0;

  const fetchData = useCallback(async () => {
    try {
      const [updatesRes, meRes] = await Promise.all([fetch("/api/updates"), fetch("/api/auth/me")]);
      if (updatesRes.ok) {
        const data = await updatesRes.json();
        setUpdates(data.updates || []);
      }
      if (meRes.ok) {
        const me = await meRes.json();
        setSubscription(me.subscription || null);
        setMemberSince(me.createdAt || null);
        setRoles(me.roles || []);
      }
    } catch {
      // The page still renders without live data.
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
        if (res.status === 402) await fetchData();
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
      setDownloadError("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setDownloading(false);
    }
  };

  const daysBar = subscription
    ? Math.min(100, Math.max(3, (subscription.daysLeft / ((plan?.months || 1) * 30)) * 100))
    : 0;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-[#ece6db]/[0.06] bg-[#111110]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
          <span className="text-sm tracking-[0.35em] text-[#ece6db]/85">ANOMEA</span>
          <div className="flex items-center gap-3">
            {isAdmin && (
              <Link href="/admin" className="btn btn-sand rounded-full px-4 py-2 text-xs tracking-[0.12em]">
                Админ-панель
              </Link>
            )}
            <span className="hidden text-xs text-[#8f897d] sm:inline">{username}</span>
            <button
              onClick={handleLogout}
              className="btn btn-ghost rounded-full px-4 py-2 text-xs tracking-[0.12em]"
            >
              Выйти
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-20 pt-10">
        <div className="fade-up mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="label mb-3">Личный кабинет</p>
            <h1 className="text-3xl font-light tracking-[0.05em] md:text-4xl">Здравствуйте, {username}</h1>
            <p className="mt-2 text-sm text-[#8f897d]">
              {memberSince ? `В круге с ${fmtDate(memberSince)}` : "Добро пожаловать в круг"}
            </p>
            {roles.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {roles.map((r) => (
                  <span
                    key={r}
                    className="rounded-full border border-[#c9b99a]/25 bg-[#c9b99a]/[0.06] px-3 py-1 text-[11px] tracking-[0.08em] text-[#d9ccb2]"
                  >
                    {ROLE_LABEL[r] || r}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="tabs self-start">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                data-active={section === s.id}
                onClick={() => setSection(s.id)}
                className="tab"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Overview */}
        {section === "overview" && (
          <div className="fade-in grid gap-5 md:grid-cols-3">
            <div className="card p-7">
              <p className="label mb-5">Доступ</p>
              <p className="text-2xl font-light">{hasAccess ? "Полный" : "Ограничен"}</p>
              <p className="mt-2 text-xs leading-relaxed text-[#8f897d]">
                {hasAccess ? "Материалы открыты для скачивания." : "Оформите подписку, чтобы открыть материалы."}
              </p>
            </div>
            <div className="card p-7">
              <p className="label mb-5">Подписка</p>
              <p className="text-2xl font-light">
                {isAdmin ? "Владелец" : subscription ? `${subscription.daysLeft} ${pluralDays(subscription.daysLeft)}` : "Нет"}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#8f897d]">
                {isAdmin
                  ? "Безлимитный доступ ко всему кругу."
                  : subscription
                    ? `${plan?.name || subscription.plan} · до ${fmtDate(subscription.expiresAt)}`
                    : "Тарифы от 299 ₽ в месяц."}
              </p>
            </div>
            <div className="card p-7">
              <p className="label mb-5">В круге</p>
              <p className="text-2xl font-light">
                {memberDays} {pluralDays(memberDays)}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#8f897d]">Со дня регистрации.</p>
            </div>

            <div className="card flex flex-col justify-between gap-6 p-7 md:col-span-3 md:flex-row md:items-center">
              <div>
                <p className="label mb-3">Быстрый доступ</p>
                <p className="text-sm text-[#8f897d]">
                  {hasAccess ? "Скачайте свежие материалы круга." : "Откройте материалы, оформив подписку."}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => setSection(hasAccess ? "materials" : "subscription")}
                  className={`btn px-6 py-3 text-xs uppercase tracking-[0.15em] ${hasAccess ? "btn-primary" : "btn-sand"}`}
                >
                  {hasAccess ? "К материалам" : "Подписка"}
                </button>
                <button
                  onClick={() => setSection("updates")}
                  className="btn btn-ghost px-6 py-3 text-xs uppercase tracking-[0.15em]"
                >
                  Апдейт-лог
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Materials */}
        {section === "materials" && (
          <div className="fade-in card mx-auto max-w-xl p-8 md:p-10 text-center">
            <div className="mx-auto mb-7 flex h-14 w-14 items-center justify-center rounded-full border border-[#ece6db]/10 bg-[#ece6db]/[0.03]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#c9b99a" strokeWidth="1.6">
                {hasAccess ? (
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
                ) : (
                  <>
                    <rect x="4" y="11" width="16" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 018 0v4" />
                  </>
                )}
              </svg>
            </div>
            <p className="label mb-3">Материалы круга</p>
            <h2 className="mb-3 text-2xl font-light">{hasAccess ? "Скачать файл" : "Материалы закрыты"}</h2>
            <p className="mx-auto mb-8 max-w-sm text-sm leading-relaxed text-[#8f897d]">
              {hasAccess
                ? "Исключительные материалы для участников круга — доступны в любой момент."
                : "Скачивание откроется сразу после оформления подписки."}
            </p>
            <button
              onClick={handleDownload}
              disabled={downloading}
              className={`btn mx-auto w-full max-w-xs py-3.5 uppercase tracking-[0.2em] ${hasAccess ? "btn-primary" : "btn-locked"}`}
            >
              {downloading ? "Загрузка..." : hasAccess ? "Скачать" : "Недоступно"}
            </button>
            {!hasAccess && (
              <button
                onClick={() => setSection("subscription")}
                className="mt-5 text-xs text-[#c9b99a] transition-colors hover:text-[#ece6db]"
              >
                Посмотреть тарифы
              </button>
            )}
            {downloadError && <p className="mt-5 text-xs text-[#c48b80]">{downloadError}</p>}
          </div>
        )}

        {/* Subscription */}
        {section === "subscription" && (
          <div className="fade-in space-y-5">
            {isAdmin ? (
              <div className="card p-8 md:p-10">
                <p className="label mb-3">Владелец круга</p>
                <h2 className="mb-3 text-2xl font-light">Доступ без ограничений</h2>
                <p className="max-w-md text-sm leading-relaxed text-[#8f897d]">
                  Все материалы открыты. Подписки участникам выдаются в админ-панели.
                </p>
              </div>
            ) : subscription ? (
              <div className="card p-8 md:p-10">
                <div className="mb-8 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                  <div>
                    <p className="label mb-3">Ваш тариф</p>
                    <h2 className="text-2xl font-light">{plan ? plan.name : subscription.plan}</h2>
                  </div>
                  <p className="text-sm text-[#8f897d]">
                    до {fmtDate(subscription.expiresAt)} · {subscription.daysLeft} {pluralDays(subscription.daysLeft)}
                  </p>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#ece6db]/10">
                  <div className="h-full rounded-full bg-[#c9b99a] transition-all duration-700" style={{ width: `${daysBar}%` }} />
                </div>
                <button
                  onClick={() => setBuyOpen(true)}
                  className="btn btn-ghost mt-8 px-5 py-2.5 text-xs uppercase tracking-[0.15em]"
                >
                  Продлить
                </button>
              </div>
            ) : (
              <div className="card p-8 md:p-10">
                <p className="label mb-3">Тарифы</p>
                <h2 className="mb-2 text-2xl font-light">Выберите подписку</h2>
                <p className="mb-8 text-sm text-[#8f897d]">Доступ открывается сразу после оформления.</p>
                <div className="grid gap-3 md:grid-cols-3">
                  {PLANS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setBuyOpen(true)}
                      className="card-quiet p-5 text-left transition-colors hover:border-[#c9b99a]/40"
                    >
                      <p className="text-xs text-[#8f897d]">{p.name}</p>
                      <p className="mt-3 text-xl font-light">{formatPrice(p.price)}</p>
                      {p.oldPrice && (
                        <p className="mt-0.5 text-[11px] text-[#8f897d] line-through">{formatPrice(p.oldPrice)}</p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Forum */}
        {section === "forum" && <ForumSection />}

        {/* Updates */}
        {section === "updates" && (
          <div className="fade-in card p-8 md:p-10">
            <div className="mb-8">
              <p className="label mb-3">Апдейт-лог</p>
              <h2 className="text-2xl font-light">Что нового в круге</h2>
            </div>

            {updatesLoading ? (
              <p className="text-sm text-[#8f897d]">Загрузка...</p>
            ) : updates.length === 0 ? (
              <p className="text-sm text-[#8f897d]">Пока нет обновлений.</p>
            ) : (
              <>
                <ol className="space-y-8">
                  {(showAllUpdates ? updates : updates.slice(0, 4)).map((u) => (
                    <li
                      key={u.id}
                      className="grid gap-2 border-t border-[#ece6db]/[0.07] pt-7 first:border-t-0 first:pt-0 md:grid-cols-[130px_1fr] md:gap-8"
                    >
                      <div className="text-xs text-[#8f897d]">
                        <p>{fmtDate(u.createdAt)}</p>
                        {u.version && <p className="mt-1 text-[#c9b99a]">{u.version}</p>}
                      </div>
                      <div>
                        <p className="label mb-2 text-[#c9b99a]/80">{u.tag}</p>
                        <h3 className="mb-2 text-base font-light">{u.title}</h3>
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#8f897d]">{u.description}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                {updates.length > 4 && (
                  <button
                    onClick={() => setShowAllUpdates((v) => !v)}
                    className="mt-8 text-xs text-[#8f897d] transition-colors hover:text-[#ece6db]"
                  >
                    {showAllUpdates ? "Свернуть" : `Показать все (${updates.length})`}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </main>

      <footer className="px-6 py-8 text-center">
        <span className="label">Люди · Идеи · Возможности</span>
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
