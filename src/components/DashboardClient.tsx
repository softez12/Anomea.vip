"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import DownloadLoader from "./DownloadLoader";
import AnomeaMark from "./AnomeaMark";
import Avatar from "./Avatar";
import { applyAppearance, petSkinFilter, petSpeciesEmoji, petSpeciesImage, themeById, SITE_BG_IDS, DEFAULT_SITE_PREFS, type SitePrefs } from "@/lib/appearance";
import { getPlan, formatPrice, PLANS } from "@/lib/plans";

// Heavy, off-screen components: loaded on demand so the cabinet opens faster.
const BuySubscriptionModal = dynamic(() => import("./BuySubscriptionModal"), { ssr: false });
const ForumSection = dynamic(() => import("./ForumSection"), { ssr: false });
const SupportSection = dynamic(() => import("./SupportSection"), { ssr: false });
const ProfileEditor = dynamic(() => import("./ProfileEditor"), { ssr: false });
const WeatherEffect = dynamic(() => import("./WeatherEffect"), { ssr: false });
const CursorPet = dynamic(() => import("./CursorPet"), { ssr: false });
const CursorGlow = dynamic(() => import("./CursorGlow"), { ssr: false });
const ThemeScene = dynamic(() => import("@/components/ThemeScene"), { ssr: false });

interface Props {
  username: string;
  isAdmin: boolean;
  /** Resolved by the server (owner or beta tester) — no client race. */
  canManageTickets?: boolean;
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

interface LoaderInfo {
  filename: string;
  version: string | null;
  size: number;
  sha256: string;
  createdAt: string;
}

function fmtBytes(n: number): string {
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(2)} МБ`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} КБ`;
  return `${n} Б`;
}

function maskHwid(hwid: string): string {
  return hwid.length <= 18 ? hwid : `${hwid.slice(0, 12)}…${hwid.slice(-4)}`;
}

type Section = "overview" | "materials" | "subscription" | "updates" | "forum" | "settings" | "support";

const SECTIONS: { id: Section; label: string }[] = [
  { id: "overview", label: "Обзор" },
  { id: "materials", label: "Материалы" },
  { id: "subscription", label: "Подписка" },
  { id: "updates", label: "Апдейт-лог" },
  { id: "forum", label: "Форум" },
  { id: "settings", label: "Настройки" },
  { id: "support", label: "Поддержка" },
];

const FEATURES: { title: string; description: string; img: string }[] = [
  {
    title: "Лоадер Anomea",
    description: "Фирменный лоадер: подписки, игры и быстрый запуск — всё в одном окне.",
    img: "/features/loader.jpg",
  },
  {
    title: "Расширенный мувмент",
    description: "Расширенное движение: стрейфы, распрыжки и плавность на любом сервере.",
    img: "/features/movement.jpg",
  },
  {
    title: "Расширенный визуал",
    description: "ESP, цветные модели, небо и эффекты — картинка чище, информации больше.",
    img: "/features/visuals.jpg",
  },
  {
    title: "Скинченджер",
    description: "Инвентарь-ченджер: любые скины, ножи и перчатки — прямо в игре.",
    img: "/features/skinchanger.jpg",
  },
  {
    title: "Рейдж",
    description: "Рейдж-режим для жёсткой игры: максимум скорости и подавления.",
    img: "/features/rage.jpg",
  },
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

export default function DashboardClient({ username, isAdmin, canManageTickets: serverCanManage = false }: Props) {
  const router = useRouter();
  const [section, setSection] = useState<Section>("overview");
  // Sections stay mounted once visited (hidden instead of unmounted), so
  // switching tabs back is instant and drafts/scroll are preserved.
  const [visited, setVisited] = useState<ReadonlySet<Section>>(() => new Set<Section>(["overview"]));
  const go = (s: Section) => {
    setSection(s);
    setVisited((prev) => (prev.has(s) ? prev : new Set(prev).add(s)));
  };
  const [buyOpen, setBuyOpen] = useState(false);
  const [updates, setUpdates] = useState<UpdateEntry[]>([]);
  const [updatesLoading, setUpdatesLoading] = useState(true);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [memberSince, setMemberSince] = useState<string | null>(null);
  const [uid, setUid] = useState<number | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [loader, setLoader] = useState<LoaderInfo | null>(null);
  const [hwid, setHwid] = useState<string | null>(null);
  const [hwidBusy, setHwidBusy] = useState(false);
  const [meCanManage, setMeCanManage] = useState(false);
  const [prefs, setPrefs] = useState<SitePrefs>({ ...DEFAULT_SITE_PREFS });
  const [myAvatar, setMyAvatar] = useState<{ avatarUrl: string | null; nickColor: string }>({ avatarUrl: null, nickColor: "" });
  const [showAllUpdates, setShowAllUpdates] = useState(false);
  const [now] = useState(() => Date.now());

  const hasAccess = isAdmin || Boolean(subscription);
  const canManage = serverCanManage || isAdmin || meCanManage || roles.includes("beta");
  const plan = subscription ? getPlan(subscription.plan) : undefined;
  const memberDays = memberSince
    ? Math.max(0, Math.floor((now - new Date(memberSince).getTime()) / 86400000))
    : 0;

  const fetchData = useCallback(async () => {
    try {
      const [updatesRes, meRes, profileRes, loaderRes] = await Promise.all([
        fetch("/api/updates"),
        fetch("/api/auth/me"),
        fetch("/api/profile/me"),
        fetch("/api/download/loader?meta=1").catch(() => null),
      ]);
      if (profileRes.ok) {
        const prof = await profileRes.json().catch(() => null);
        if (prof?.profile) {
          setPrefs({
            theme: prof.profile.theme || "violet",
            weather: prof.profile.weather || "none",
            petEnabled: Boolean(prof.profile.petEnabled),
            weatherIntensity: prof.profile.weatherIntensity ?? 100,
            petSize: prof.profile.petSize ?? 56,
            animationsOff: Boolean(prof.profile.animationsOff),
            siteBg: prof.profile.siteBg || "glow",
            petSkin: prof.profile.petSkin || "classic",
            cursorGlow: Boolean(prof.profile.cursorGlow),
            fontStyle: prof.profile.fontStyle || "unbounded",
            accent1: prof.profile.accent1 || "",
            accent2: prof.profile.accent2 || "",
            bgUrl: prof.profile.bgUrl ?? null,
            cardStyle: prof.profile.cardStyle || "default",
            uiRadius: prof.profile.uiRadius || "default",
            cursorRing: Boolean(prof.profile.cursorRing),
            petActive: prof.profile.petActive !== false,
            glowIntensity: prof.profile.glowIntensity ?? 100,
            bgPreset: prof.profile.bgPreset || "none",
            bgDim: prof.profile.bgDim ?? 68,
            bgBlur: prof.profile.bgBlur ?? 0,
            petSpecies: prof.profile.petSpecies || "frog",
            cursorSparkles: Boolean(prof.profile.cursorSparkles),
          });
          setMyAvatar({ avatarUrl: prof.profile.avatarUrl ?? null, nickColor: prof.profile.nickColor ?? "" });
        }
      }
      if (updatesRes.ok) {
        const data = await updatesRes.json();
        setUpdates(data.updates || []);
      }
      if (meRes.ok) {
        const me = await meRes.json();
        setSubscription(me.subscription || null);
        setMemberSince(me.createdAt || null);
        setUid(typeof me.uid === "number" ? me.uid : null);
        setRoles(me.roles || []);
        setMeCanManage(Boolean(me.canManageTickets) || (me.roles || []).includes("beta"));
        setHwid(me.hwid || null);
      }
      if (loaderRes && loaderRes.ok) {
        const data = await loaderRes.json().catch(() => ({}));
        setLoader(data.loader || null);
      } else {
        setLoader(null);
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

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("section");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (wanted && SECTIONS.some((x) => x.id === wanted)) go(wanted as Section);
  }, []);

  // Site appearance (theme color) follows the saved preference everywhere.
  useEffect(() => {
    applyAppearance(prefs.theme, prefs.accent1, prefs.accent2);
    const scene = themeById(prefs.theme).scene;
    if (scene) document.documentElement.dataset.scene = scene;
    else delete document.documentElement.dataset.scene;
  }, [prefs.theme, prefs.accent1, prefs.accent2]);

  useEffect(() => {
    document.documentElement.classList.toggle("no-motion", prefs.animationsOff);
  }, [prefs.animationsOff]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.bg = (SITE_BG_IDS as readonly string[]).includes(prefs.siteBg) ? prefs.siteBg : "glow";
    root.dataset.cards = prefs.cardStyle;
    root.dataset.radius = prefs.uiRadius;
  }, [prefs.siteBg, prefs.cardStyle, prefs.uiRadius]);

  useEffect(() => {
    document.documentElement.classList.toggle("font-clean", prefs.fontStyle === "clean");
    document.documentElement.classList.toggle("font-round", prefs.fontStyle === "round");
    document.documentElement.classList.toggle("font-serif", prefs.fontStyle === "serif");
    document.documentElement.classList.toggle("font-mono", prefs.fontStyle === "mono");
  }, [prefs.fontStyle]);

  // Online time ticker for the "Времятель" quest: +60s a minute while visible.
  useEffect(() => {
    const beat = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/profile/heartbeat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seconds: 60 }),
      }).catch(() => {});
    };
    const timer = setInterval(beat, 60000);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const fetchFile = async (onProgress: (r: number | null) => void): Promise<Blob> => {
    const res = await fetch("/api/download/loader");
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      if (res.status === 402) await fetchData();
      throw new Error(data.error || "Не удалось скачать файл");
    }
    const total = Number(res.headers.get("content-length")) || 0;
    if (!res.body) return res.blob();
    const reader = res.body.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      onProgress(total ? Math.min(received / total, 1) : null);
    }
    return new Blob(chunks as BlobPart[], { type: "application/octet-stream" });
  };

  const handleResetOwnHwid = async () => {
    if (
      !window.confirm(
        "Сбросить привязку HWID? Следующий вход в лоадер привяжет аккаунт к тому компьютеру, с которого вы войдёте."
      )
    )
      return;
    setHwidBusy(true);
    try {
      const res = await fetch("/api/hwid", { method: "DELETE" });
      if (res.ok) await fetchData();
    } finally {
      setHwidBusy(false);
    }
  };


  const daysBar = subscription
    ? Math.min(100, Math.max(3, (subscription.daysLeft / ((plan?.months || 1) * 30)) * 100))
    : 0;

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <ThemeScene key={prefs.theme} scene={themeById(prefs.theme).scene} animationsOff={prefs.animationsOff} />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-80"
        style={{ background: "radial-gradient(ellipse 60% 100% at 50% -20%, color-mix(in srgb, var(--acc1) 13%, transparent), transparent 70%)" }}
      />
      <header className="sticky top-0 z-20 border-b border-[#f5f2fb]/[0.06] bg-[#0c0b10]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <span className="font-display flex items-center gap-2.5 text-[15px] font-semibold text-[#f5f2fb]"><AnomeaMark />Anomea</span>
          <div className="flex items-center gap-3">
            {isAdmin && (
              <Link href="/admin" className="btn btn-sand rounded-full px-4 py-2 text-xs tracking-[0.12em]">
                Админ-панель
              </Link>
            )}
            <Link
              href={`/profile/${encodeURIComponent(username)}`}
              title="Мой профиль"
              className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] py-1 pl-1 pr-3 transition-all duration-150 hover:border-white/25 hover:bg-white/[0.06]"
            >
              <Avatar username={username} avatarUrl={myAvatar.avatarUrl} nickColor={myAvatar.nickColor} className="h-8 w-8 text-xs" />
              <span className="hidden text-xs font-medium sm:inline" style={{ color: myAvatar.nickColor || undefined }}>
                {username}
              </span>
            </Link>
            <button
              onClick={handleLogout}
              className="btn btn-ghost rounded-full px-4 py-2 text-xs tracking-[0.12em]"
            >
              Выйти
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-20 pt-10">
        <div className="fade-up mb-10 flex flex-col gap-8">
          <div>
            <p className="label mb-3">Личный кабинет</p>
            <h1 className="text-3xl font-semibold tracking-[-0.035em] md:text-4xl">Здравствуйте, {username}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-[#958ea5]">
              {uid !== null && (
                <span
                  title="Ваш номер в круге: 0 — владелец, дальше по порядку регистрации"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#b8a2ff]/25 bg-[#b8a2ff]/[0.08] px-2.5 py-0.5 font-mono text-[11px] tracking-[0.08em] text-[#d1c9e0]"
                >
                  <span className="text-[#b8a2ff]/80">UID</span>
                  <span className="font-semibold text-[#f5f2fb]">{uid}</span>
                </span>
              )}
              <span>{memberSince ? `В круге с ${fmtDate(memberSince)}` : "Добро пожаловать в круг"}</span>
            </p>
            {roles.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {roles.map((r) => (
                  <span
                    key={r}
                    className="rounded-full border border-[#b8a2ff]/25 bg-[#b8a2ff]/[0.06] px-3 py-1 text-[11px] tracking-[0.08em] text-[#d1c9e0]"
                  >
                    {ROLE_LABEL[r] || r}
                  </span>
                ))}
              </div>
            )}
          </div>
          <nav className="tabs tabs-grid" aria-label="Разделы кабинета">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                data-active={section === s.id}
                onClick={() => go(s.id)}
                className="tab"
              >
                {s.label}
              </button>
            ))}
          </nav>
          <hr className="glow-line mt-2" aria-hidden />
        </div>

        {/* Overview */}
        {visited.has("overview") && (
          <div className="panel-enter" hidden={section !== "overview"}>
          <div className="fade-in grid gap-5 md:grid-cols-3">
            <div className="card p-7">
              <p className="label mb-5">Доступ</p>
              <p className="text-2xl font-medium">{hasAccess ? "Полный" : "Ограничен"}</p>
              <p className="mt-2 text-xs leading-relaxed text-[#958ea5]">
                {hasAccess ? "Материалы открыты для скачивания." : "Оформите подписку, чтобы открыть материалы."}
              </p>
            </div>
            <div className="card p-7">
              <p className="label mb-5">Подписка</p>
              <p className="text-2xl font-medium">
                {isAdmin ? "Владелец" : subscription ? `${subscription.daysLeft} ${pluralDays(subscription.daysLeft)}` : "Нет"}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#958ea5]">
                {isAdmin
                  ? "Безлимитный доступ ко всему кругу."
                  : subscription
                    ? `${plan?.name || subscription.plan} · до ${fmtDate(subscription.expiresAt)}`
                    : "Тарифы от 50 ₽ в месяц."}
              </p>
            </div>
            <div className="card p-7">
              <p className="label mb-5">В круге</p>
              <p className="text-2xl font-medium">
                {memberDays} {pluralDays(memberDays)}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#958ea5]">Со дня регистрации.</p>
            </div>

            <div className="card p-7 md:col-span-3">
              <p className="label mb-5">Привязка к компьютеру (HWID)</p>
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-sm">{hwid ? maskHwid(hwid) : "Не привязан"}</p>
                  <p className="mt-2 max-w-xl text-xs leading-relaxed text-[#958ea5]">
                    {hwid
                      ? "Лоадер запускается только на этом компьютере. Сбросьте привязку, чтобы войти с нового ПК."
                      : "Привяжется автоматически при первом входе в лоадер."}
                    {isAdmin
                      ? " Сброс HWID другим участникам — в админ-панели, вкладка «Участники»."
                      : ""}
                  </p>
                </div>
                {hwid && (
                  <button
                    onClick={handleResetOwnHwid}
                    disabled={hwidBusy}
                    className="btn btn-ghost shrink-0 px-5 py-2.5 text-xs uppercase tracking-[0.15em] hover:text-[#e9a4af]"
                  >
                    {hwidBusy ? "Сброс..." : "Сбросить HWID"}
                  </button>
                )}
              </div>
            </div>

            <div className="card flex flex-col justify-between gap-6 p-7 md:col-span-3 md:flex-row md:items-center">
              <div>
                <p className="label mb-3">Быстрый доступ</p>
                <p className="text-sm text-[#958ea5]">
                  {hasAccess ? "Скачайте свежие материалы круга." : "Откройте материалы, оформив подписку."}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => go(hasAccess ? "materials" : "subscription")}
                  className={`btn px-6 py-3 text-xs uppercase tracking-[0.15em] ${hasAccess ? "btn-primary" : "btn-sand"}`}
                >
                  {hasAccess ? "К материалам" : "Подписка"}
                </button>
                <button
                  onClick={() => go("updates")}
                  className="btn btn-ghost px-6 py-3 text-xs uppercase tracking-[0.15em]"
                >
                  Апдейт-лог
                </button>
                <button
                  onClick={() => go("forum")}
                  className="btn btn-ghost px-6 py-3 text-xs uppercase tracking-[0.15em]"
                >
                  Форум и квесты
                </button>
                <Link
                  href={`/profile/${encodeURIComponent(username)}`}
                  className="btn btn-ghost px-6 py-3 text-xs uppercase tracking-[0.15em]"
                >
                  Мой профиль ↗
                </Link>
              </div>
            </div>

            {/* Features showcase */}
            <section className="md:col-span-3">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="label mb-2">Возможности круга</p>
                  <h2 className="text-2xl font-semibold tracking-[-0.03em]">Что внутри</h2>
                </div>
                <button
                  onClick={() => go(hasAccess ? "materials" : "subscription")}
                  className="btn btn-ghost rounded-full px-5 py-2.5 text-xs tracking-[0.12em]"
                >
                  {hasAccess ? "Скачать материалы" : "Открыть доступ"}
                </button>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                {FEATURES.map((f, i) => (
                  <figure
                    key={f.title}
                    onClick={() => go(hasAccess ? "materials" : "subscription")}
                    className={`card forum-card group fade-up cursor-pointer overflow-hidden transition-shadow duration-150 hover:shadow-[0_26px_54px_-22px_var(--acc1)] ${
                      i === FEATURES.length - 1 ? "sm:col-span-2 sm:mx-auto sm:w-full sm:max-w-[calc(50%-10px)]" : ""
                    }`}
                    style={{ animationDelay: `${i * 70}ms` }}
                  >
                    <div className="relative aspect-[16/10] overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={f.img}
                        alt={f.title}
                        width={1000}
                        height={625}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover saturate-[1.05] transition-[transform,filter] duration-500 ease-out group-hover:scale-[1.04] group-hover:saturate-[1.15]"
                      />
                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-[#0c0b10]/90 via-[#0c0b10]/35 to-transparent"
                      />
                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 -translate-x-[130%] bg-gradient-to-r from-transparent via-white/[0.13] to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[130%]"
                      />
                      <span className="absolute right-4 top-4 rounded-full border border-white/15 bg-[#0c0b10]/55 px-2.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-[#d9ccff] backdrop-blur-sm">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <figcaption className="absolute inset-x-0 bottom-0 p-5 md:p-6">
                        <span className="mb-2 inline-flex translate-y-1 items-center gap-1 rounded-full border border-white/20 bg-[#0c0b10]/60 px-2.5 py-1 text-[10px] font-semibold tracking-[0.14em] text-[#e6dcff] opacity-0 backdrop-blur-sm transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                          {hasAccess ? "Скачать →" : "Открыть доступ →"}
                        </span>
                        <h3 className="text-lg font-semibold tracking-[-0.02em] text-white md:text-xl">{f.title}</h3>
                        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#c9c2db] md:text-[13px]">
                          {f.description}
                        </p>
                      </figcaption>
                    </div>
                  </figure>
                ))}
              </div>
            </section>
          </div>
          </div>
        )}

        {/* Materials */}
        {visited.has("materials") && (
          <div className="panel-enter" hidden={section !== "materials"}>
          <div className="fade-in card mx-auto max-w-xl p-8 md:p-10 text-center">
            <div className="mx-auto mb-7 flex h-14 w-14 items-center justify-center rounded-full border border-[#f5f2fb]/10 bg-[#f5f2fb]/[0.03]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#b8a2ff" strokeWidth="1.6">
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
            <h2 className="mb-3 text-2xl font-medium">
              {hasAccess ? (loader ? "Скачать лоадер" : "Лоадер пока нет") : "Материалы закрыты"}
            </h2>
            <p className="mx-auto mb-8 max-w-sm text-sm leading-relaxed text-[#958ea5]">
              {hasAccess
                ? loader
                  ? "Актуальный лоадер Anomea — войдите в него со своим аккаунтом, DLL он получит сам."
                  : "Владелец ещё не загрузил лоадер. Загляните чуть позже."
                : "Скачивание откроется сразу после оформления подписки."}
            </p>
            {hasAccess && loader && (
              <p className="mb-6 text-xs text-[#958ea5]">
                {loader.filename}
                {loader.version ? ` · v${loader.version}` : ""} · {fmtBytes(loader.size)}
              </p>
            )}
            {hasAccess && !loader && !updatesLoading ? (
              <p className="mx-auto max-w-xs text-xs text-[#958ea5]">Лоадер ещё не загружен на сервер.</p>
            ) : (
              <DownloadLoader
                onDownload={fetchFile}
                filename={loader?.filename || "Loader.exe"}
                locked={!hasAccess}
                disabled={hasAccess && !loader}
                onLocked={() => go("subscription")}
              />
            )}
            {!hasAccess && (
              <button
                onClick={() => go("subscription")}
                className="mt-5 text-xs text-[#b8a2ff] transition-colors hover:text-[#f5f2fb]"
              >
                Посмотреть тарифы
              </button>
            )}
          </div>
          </div>
        )}

        {/* Subscription */}
        {visited.has("subscription") && (
          <div className="panel-enter" hidden={section !== "subscription"}>
          <div className="fade-in space-y-5">
            {isAdmin ? (
              <div className="card p-8 md:p-10">
                <p className="label mb-3">Владелец круга</p>
                <h2 className="mb-3 text-2xl font-medium">Доступ без ограничений</h2>
                <p className="max-w-md text-sm leading-relaxed text-[#958ea5]">
                  Все материалы открыты. Подписки участникам выдаются в админ-панели.
                </p>
              </div>
            ) : subscription ? (
              <div className="card p-8 md:p-10">
                <div className="mb-8 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                  <div>
                    <p className="label mb-3">Ваш тариф</p>
                    <h2 className="text-2xl font-medium">{plan ? plan.name : subscription.plan}</h2>
                  </div>
                  <p className="text-sm text-[#958ea5]">
                    до {fmtDate(subscription.expiresAt)} · {subscription.daysLeft} {pluralDays(subscription.daysLeft)}
                  </p>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#f5f2fb]/10">
                  <div className="h-full rounded-full bg-[#b8a2ff] transition-all duration-700" style={{ width: `${daysBar}%` }} />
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
                <h2 className="mb-2 text-2xl font-medium">Выберите подписку</h2>
                <p className="mb-8 text-sm text-[#958ea5]">Доступ открывается сразу после оформления.</p>
                <div className="grid gap-3 md:grid-cols-3">
                  {PLANS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setBuyOpen(true)}
                      className="card-quiet p-5 text-left transition-colors hover:border-[#b8a2ff]/40"
                    >
                      <p className="text-xs text-[#958ea5]">{p.name}</p>
                      <p className="mt-3 text-xl font-medium">{formatPrice(p.price)}</p>
                      {p.oldPrice && (
                        <p className="mt-0.5 text-[11px] text-[#958ea5] line-through">{formatPrice(p.oldPrice)}</p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          </div>
        )}

        {/* Forum */}
        {visited.has("forum") && (<div className="panel-enter" hidden={section !== "forum"}><ForumSection /></div>)}

        {/* Settings: profile customization + site appearance */}
        {visited.has("settings") && (
          <div className="panel-enter" hidden={section !== "settings"}>
            <ProfileEditor username={username} onPrefsChange={setPrefs} />
          </div>
        )}

        {/* Support */}
        {visited.has("support") && (
          <div className="panel-enter" hidden={section !== "support"}>
            <SupportSection canManage={canManage} username={username} onAccessChanged={() => fetchData()} />
          </div>
        )}

        {/* Updates */}
        {visited.has("updates") && (
          <div className="panel-enter" hidden={section !== "updates"}>
          <div className="fade-in card p-8 md:p-10">
            <div className="mb-8">
              <p className="label mb-3">Апдейт-лог</p>
              <h2 className="text-2xl font-medium">Что нового в круге</h2>
            </div>

            {updatesLoading ? (
              <p className="text-sm text-[#958ea5]">Загрузка...</p>
            ) : updates.length === 0 ? (
              <p className="text-sm text-[#958ea5]">Пока нет обновлений.</p>
            ) : (
              <>
                <ol className="space-y-8">
                  {(showAllUpdates ? updates : updates.slice(0, 4)).map((u) => (
                    <li
                      key={u.id}
                      className="grid gap-2 border-t border-[#f5f2fb]/[0.07] pt-7 first:border-t-0 first:pt-0 md:grid-cols-[130px_1fr] md:gap-8"
                    >
                      <div className="text-xs text-[#958ea5]">
                        <p>{fmtDate(u.createdAt)}</p>
                        {u.version && <p className="mt-1 text-[#b8a2ff]">{u.version}</p>}
                      </div>
                      <div>
                        <p className="label mb-2 text-[#b8a2ff]/80">{u.tag}</p>
                        <h3 className="mb-2 text-base font-medium">{u.title}</h3>
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#958ea5]">{u.description}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                {updates.length > 4 && (
                  <button
                    onClick={() => setShowAllUpdates((v) => !v)}
                    className="mt-8 text-xs text-[#958ea5] transition-colors hover:text-[#f5f2fb]"
                  >
                    {showAllUpdates ? "Свернуть" : `Показать все (${updates.length})`}
                  </button>
                )}
              </>
            )}
          </div>
          </div>
        )}
      </main>

      <div className="mx-auto max-w-6xl px-6" aria-hidden>
        <hr className="glow-line" />
      </div>
      <footer className="px-6 py-8 text-center">
        <span className="label">Люди · Идеи · Возможности</span>
      </footer>

      {prefs.weather !== "none" && <WeatherEffect type={prefs.weather} intensity={prefs.weatherIntensity} />}
      {(prefs.cursorGlow || prefs.cursorRing || prefs.cursorSparkles) && <CursorGlow glow={prefs.cursorGlow} ring={prefs.cursorRing} intensity={prefs.glowIntensity} sparkles={prefs.cursorSparkles} />}
      {prefs.petEnabled && <CursorPet enabled size={prefs.petSize} skinFilter={petSkinFilter(prefs.petSkin)} active={prefs.petActive} speciesEmoji={petSpeciesEmoji(prefs.petSpecies)} speciesImage={petSpeciesImage(prefs.petSpecies)} />}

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
