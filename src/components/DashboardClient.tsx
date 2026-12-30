"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BuySubscriptionModal from "./BuySubscriptionModal";
import { getPlan } from "@/lib/plans";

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
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [buyOpen, setBuyOpen] = useState(false);
  const [updates, setUpdates] = useState<UpdateEntry[]>([]);
  const [updatesLoading, setUpdatesLoading] = useState(true);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [memberSince, setMemberSince] = useState<string | null>(null);
  const [showAllUpdates, setShowAllUpdates] = useState(false);
  const [now] = useState(() => Date.now());

  const hasAccess = isAdmin || Boolean(subscription);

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

  const memberDays = memberSince
    ? Math.max(0, Math.floor((now - new Date(memberSince).getTime()) / 86400000))
    : 0;
  const plan = subscription ? getPlan(subscription.plan) : undefined;
  const visibleUpdates = showAllUpdates ? updates : updates.slice(0, 3);

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-6 py-6">
        <span className="text-sm tracking-[0.35em] text-[#ece6db]/80">ANOMEA</span>
        <div className="flex items-center gap-3">
          {isAdmin && (
            <Link href="/admin" className="btn btn-ghost rounded-full px-4 py-2 text-xs tracking-[0.15em] uppercase">
              Админ-панель
            </Link>
          )}
          <button
            onClick={handleLogout}
            className="btn btn-ghost rounded-full px-4 py-2 text-xs tracking-[0.15em] uppercase"
          >
            Выйти
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-6 pb-16 pt-6">
        {/* Greeting */}
        <section className="fade-up">
          <p className="label mb-3">Личный кабинет</p>
          <h1 className="text-3xl font-light tracking-[0.06em] md:text-4xl">{username}</h1>
          <p className="mt-2 text-sm text-[#8f897d]">
            {memberSince ? `В круге с ${fmtDate(memberSince)}` : "Добро пожаловать в круг"}
            {memberDays > 0 && ` · ${memberDays} ${pluralDays(memberDays)}`}
          </p>
        </section>

        <div className="grid gap-6 md:grid-cols-5">
          {/* Materials */}
          <section className="fade-up delay-100 card p-7 md:col-span-2">
            <p className="label mb-4">Материалы</p>
            <h2 className="mb-3 text-xl font-light">Скачать файл</h2>
            <p className="mb-7 text-sm leading-relaxed text-[#8f897d]">
              {hasAccess
                ? "Материалы для участников круга доступны в любой момент."
                : "Материалы открываются после оформления подписки."}
            </p>
            <button
              onClick={handleDownload}
              disabled={downloading}
              className={`btn w-full py-3.5 uppercase tracking-[0.2em] ${hasAccess ? "btn-primary" : "btn-locked"}`}
            >
              {downloading ? "Загрузка..." : hasAccess ? "Скачать" : "Недоступно"}
            </button>
            {!hasAccess && (
              <button
                onClick={() => setBuyOpen(true)}
                className="mt-4 w-full text-center text-xs text-[#c9b99a] transition-colors hover:text-[#ece6db]"
              >
                Оформить подписку
              </button>
            )}
            {downloadError && <p className="mt-4 text-xs text-[#c48b80]">{downloadError}</p>}
          </section>

          {/* Subscription */}
          <section className="fade-up delay-200 card p-7 md:col-span-3">
            <p className="label mb-4">Подписка</p>
            {isAdmin ? (
              <>
                <h2 className="mb-3 text-xl font-light">Владелец круга</h2>
                <p className="text-sm leading-relaxed text-[#8f897d]">
                  Все материалы доступны без подписки. Подписки участникам выдаются в админ-панели.
                </p>
              </>
            ) : subscription ? (
              <>
                <div className="mb-5 flex items-end justify-between gap-4">
                  <h2 className="text-xl font-light">{plan ? plan.name : subscription.plan}</h2>
                  <span className="text-xs text-[#8f897d]">до {fmtDate(subscription.expiresAt)}</span>
                </div>
                <div className="h-1 overflow-hidden rounded-full bg-[#ece6db]/10">
                  <div
                    className="h-full rounded-full bg-[#c9b99a]"
                    style={{
                      width: `${Math.min(100, Math.max(3, (subscription.daysLeft / ((plan?.months || 1) * 30)) * 100))}%`,
                    }}
                  />
                </div>
                <p className="mt-3 text-xs text-[#8f897d]">
                  Осталось {subscription.daysLeft} {pluralDays(subscription.daysLeft)}
                </p>
              </>
            ) : (
              <>
                <h2 className="mb-3 text-xl font-light">Подписки пока нет</h2>
                <p className="mb-6 text-sm leading-relaxed text-[#8f897d]">
                  Оформите подписку, чтобы открыть материалы круга.
                </p>
                <button onClick={() => setBuyOpen(true)} className="btn btn-sand px-6 py-3 text-xs uppercase tracking-[0.2em]">
                  Купить подписку
                </button>
              </>
            )}
          </section>
        </div>

        {/* Update log */}
        <section className="fade-up delay-300 card p-7 md:p-8">
          <div className="mb-7 flex items-center justify-between">
            <div>
              <p className="label mb-3">Апдейт-лог</p>
              <h2 className="text-xl font-light">Что нового</h2>
            </div>
            <span className="text-xs text-[#8f897d]">{updates.length}</span>
          </div>

          {updatesLoading ? (
            <p className="text-sm text-[#8f897d]">Загрузка...</p>
          ) : updates.length === 0 ? (
            <p className="text-sm text-[#8f897d]">Пока нет обновлений.</p>
          ) : (
            <>
              <ol className="space-y-7">
                {visibleUpdates.map((u) => (
                  <li key={u.id} className="grid gap-2 border-t border-[#ece6db]/[0.07] pt-6 first:border-t-0 first:pt-0 md:grid-cols-[120px_1fr] md:gap-6">
                    <div className="text-xs text-[#8f897d]">
                      <p>{fmtDate(u.createdAt)}</p>
                      {u.version && <p className="mt-1 text-[#c9b99a]">{u.version}</p>}
                    </div>
                    <div>
                      <p className="label mb-2 text-[#c9b99a]/80">{u.tag}</p>
                      <h3 className="mb-1.5 text-base font-light">{u.title}</h3>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#8f897d]">{u.description}</p>
                    </div>
                  </li>
                ))}
              </ol>
              {updates.length > 3 && (
                <button
                  onClick={() => setShowAllUpdates((v) => !v)}
                  className="mt-8 text-xs text-[#8f897d] transition-colors hover:text-[#ece6db]"
                >
                  {showAllUpdates ? "Свернуть" : `Показать все (${updates.length})`}
                </button>
              )}
            </>
          )}
        </section>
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
