"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Props {
  username: string;
}

export default function DashboardClient({ username }: Props) {
  const router = useRouter();
  const [downloading, setDownloading] = useState(false);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const handleDownload = () => {
    setDownloading(true);
    // Simulate a download — in real usage point to actual file
    const link = document.createElement("a");
    link.href = "/api/download";
    link.download = "anomea.zip";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => setDownloading(false), 2500);
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#080808]">
      {/* Background */}
      <div
        className="absolute inset-0 z-0"
        style={{
          backgroundImage: "url('/images/hero-bg.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div className="hero-glow pointer-events-none absolute inset-0 z-0" />
      <div className="absolute inset-0 z-0 bg-black/65" />

      {/* Top nav */}
      <nav className="relative z-10 flex items-center justify-between px-6 py-8 md:px-10">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center border border-white/40 text-white font-light text-lg"
            style={{ letterSpacing: "0.05em" }}>
            N
          </div>
          <span className="text-white/60 text-xs font-light tracking-[0.25em] uppercase hidden sm:block">
            Личный кабинет
          </span>
        </div>
        <div className="flex items-center gap-5">
          <span className="text-white/70 text-xs font-light tracking-[0.15em]">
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

      {/* Main */}
      <div className="relative z-10 flex min-h-[calc(100vh-160px)] items-center justify-center px-4">
        <div className="glass-card fade-up rounded-3xl w-full max-w-lg p-8 md:p-12 glow-white">
          {/* Avatar */}
          <div className="flex justify-center mb-7">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-white/25 to-transparent blur-md" />
              <div className="relative w-24 h-24 rounded-full border border-white/20 flex items-center justify-center bg-white/5">
                <span className="text-white/90 text-4xl font-extralight">
                  {username.charAt(0).toUpperCase()}
                </span>
              </div>
            </div>
          </div>

          <div className="text-center">
            <p
              className="text-white/40 text-[10px] font-light mb-2"
              style={{ letterSpacing: "0.35em" }}
            >
              ЛИЧНЫЙ КАБИNET
            </p>
            <h2
              className="text-white font-extralight text-2xl mb-1"
              style={{ letterSpacing: "0.25em" }}
            >
              ДОБРО ПОЖАЛОВАТЬ
            </h2>
            <p className="text-white/65 font-light text-sm mb-1">{username}</p>
            <p className="text-white/30 text-xs mb-8" style={{ letterSpacing: "0.1em" }}>
              Член закрытого круга
            </p>
          </div>

          {/* PROMINENT DOWNLOAD BUTTON */}
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="btn-primary w-full rounded-2xl py-5 text-sm font-medium tracking-[0.25em] uppercase flex items-center justify-center gap-3"
          >
            {downloading ? (
              <>
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Скачивание...
              </>
            ) : (
              <>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                  <polyline points="7,10 12,15 17,10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Скачать файл
              </>
            )}
          </button>

          <p className="text-white/25 text-center text-[10px] mt-4 mb-8" style={{ letterSpacing: "0.15em" }}>
            Исключительные материалы для участников круга
          </p>

          {/* Divider */}
          <div className="flex items-center gap-4 mb-6">
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-white/25 text-[10px] tracking-[0.15em]">ОБЩЕСТВО</span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          {/* Mini stats */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-white/35 text-[9px] tracking-[0.2em] uppercase mb-1">Статус</p>
              <p className="text-white text-sm font-light flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Активный
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-white/35 text-[9px] tracking-[0.2em] uppercase mb-1">Доступ</p>
              <p className="text-white text-sm font-light">Полный</p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom */}
      <div className="relative z-10 flex items-center justify-between px-6 py-8 md:px-10">
        <div className="flex items-center gap-8">
          <span className="text-white/20 text-[10px] tracking-[0.2em] uppercase font-light">Люди</span>
          <span className="w-8 h-px bg-white/10" />
          <span className="text-white/20 text-[10px] tracking-[0.2em] uppercase font-light">Идеи</span>
          <span className="w-8 h-px bg-white/10" />
          <span className="text-white/20 text-[10px] tracking-[0.2em] uppercase font-light">Возможности</span>
        </div>
        <span className="text-white/20 text-[10px] tracking-[0.2em] uppercase font-light">
          Только по приглашению
        </span>
      </div>
    </div>
  );
}
