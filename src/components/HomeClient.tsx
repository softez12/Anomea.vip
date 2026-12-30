"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import RegisterForm from "./RegisterForm";
import LoginForm from "./LoginForm";

export default function HomeClient() {
  const [view, setView] = useState<"join" | "login">("join");
  const router = useRouter();

  const handleSuccess = (isAdmin: boolean) => {
    if (isAdmin) {
      router.push("/admin");
    } else {
      router.push("/dashboard");
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#07070b]">
      {/* Background image */}
      <div
        className="absolute inset-0 z-0"
        style={{
          backgroundImage: "url('/images/hero-bg.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      {/* Animated gradient glow */}
      <div className="hero-glow pointer-events-none absolute inset-0 z-0" />
      {/* Dark overlay */}
      <div className="absolute inset-0 z-0 bg-gradient-to-b from-black/60 via-black/55 to-[#07070b]" />
      {/* Floating orbs */}
      <div className="orb" style={{ width: 340, height: 340, background: "#7c3aed", top: "-100px", left: "-80px" }} />
      <div className="orb" style={{ width: 280, height: 280, background: "#d946ef", bottom: "-60px", right: "-60px", animationDelay: "-5s", opacity: 0.35 }} />

      {/* Top navigation */}
      <nav className="relative z-10 flex items-center justify-between px-6 py-7 md:px-10">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white font-light text-lg shadow-lg shadow-violet-500/40">
            A
          </div>
          <span className="text-white/80 text-xs font-light tracking-[0.3em] uppercase hidden sm:block">
            anomea.vip
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[10px] tracking-[0.2em] uppercase text-white/60">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Закрытое сообщество
          </span>
          <button
            onClick={() => setView("login")}
            className="btn-ghost rounded-full px-6 py-2.5 text-xs font-light tracking-[0.25em] uppercase transition-colors"
          >
            Войти
          </button>
        </div>
      </nav>

      {/* Main content */}
      <div className="relative z-10 flex min-h-[calc(100vh-140px)] items-center">
        {/* Left side — branding */}
        <div className="fade-in hidden flex-1 flex-col items-center justify-center px-10 md:flex select-none">
          <div className="mb-6 flex items-center gap-3">
            <span className="h-px w-12 bg-gradient-to-r from-transparent to-violet-400/70" />
            <span className="text-violet-200/70 text-[10px] font-light" style={{ letterSpacing: "0.4em" }}>
              Приглашение только
            </span>
            <span className="h-px w-12 bg-gradient-to-l from-transparent to-violet-400/70" />
          </div>
          <h1 className="text-gradient font-extralight text-5xl md:text-6xl mb-4 text-center" style={{ letterSpacing: "0.28em" }}>
            anomea.vip
          </h1>
          <p className="text-white/55 font-light text-xs" style={{ letterSpacing: "0.35em" }}>
            БЛИЖЕ К КРУГУ
          </p>
          <p className="mt-8 max-w-xs text-center text-white/40 text-sm font-light leading-relaxed">
            Закрытое сообщество людей, идей и возможностей.
            Вход — только по приглашению.
          </p>

          {/* Feature pills */}
          <div className="mt-9 flex flex-wrap justify-center gap-2.5 max-w-sm">
            {["Подписка", "Апдейт-лог", "Материалы", "Сообщество"].map((f) => (
              <span
                key={f}
                className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-[10px] tracking-[0.2em] uppercase text-white/60 backdrop-blur-sm"
              >
                {f}
              </span>
            ))}
          </div>

          {/* Mini stats */}
          <div className="mt-10 flex items-center gap-8">
            <div className="text-center">
              <p className="text-white text-xl font-extralight">Люди</p>
              <p className="text-white/30 text-[10px] tracking-[0.2em] uppercase mt-1">Сообщество</p>
            </div>
            <span className="w-px h-10 bg-white/15" />
            <div className="text-center">
              <p className="text-white text-xl font-extralight">Идеи</p>
              <p className="text-white/30 text-[10px] tracking-[0.2em] uppercase mt-1">Материалы</p>
            </div>
            <span className="w-px h-10 bg-white/15" />
            <div className="text-center">
              <p className="text-white text-xl font-extralight">Возможности</p>
              <p className="text-white/30 text-[10px] tracking-[0.2em] uppercase mt-1">Доступ</p>
            </div>
          </div>
        </div>

        {/* Right side — form card */}
        <div className="flex w-full items-center justify-center px-4 py-10 md:px-16">
          <div className="glass-card fade-up delay-200 rounded-3xl w-full max-w-[520px] p-8 md:p-12 glow-violet border-shine">
            {view === "join" ? (
              <RegisterForm
                onSuccess={() => handleSuccess(false)}
                onSwitchToLogin={() => setView("login")}
              />
            ) : (
              <LoginForm
                onSuccess={handleSuccess}
                onSwitchToRegister={() => setView("join")}
              />
            )}
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="relative z-10 flex items-center justify-between px-6 py-7 md:px-10">
        <div className="flex items-center gap-8">
          <span className="text-white/30 text-[10px] tracking-[0.2em] uppercase font-light">Люди</span>
          <span className="w-8 h-px bg-white/15" />
          <span className="text-white/30 text-[10px] tracking-[0.2em] uppercase font-light">Идеи</span>
          <span className="w-8 h-px bg-white/15" />
          <span className="text-white/30 text-[10px] tracking-[0.2em] uppercase font-light">Возможности</span>
        </div>
        <span className="text-white/30 text-[10px] tracking-[0.2em] uppercase font-light">
          Только по приглашению
        </span>
      </div>
    </div>
  );
}
