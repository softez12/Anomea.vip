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
    <div className="relative min-h-screen w-full overflow-hidden bg-[#080808]">
      {/* Background image */}
      <div
        className="absolute inset-0 z-0"
        style={{
          backgroundImage: "url('/images/hero-bg.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      {/* Dark overlay */}
      <div className="absolute inset-0 z-0 bg-black/40" />

      {/* Top navigation */}
      <nav className="relative z-10 flex items-center justify-between px-10 py-8">
        <div
          className="text-white font-light text-xl border border-white/40 w-9 h-9 flex items-center justify-center"
          style={{ letterSpacing: "0.05em" }}
        >
          A
        </div>
        <button
          onClick={() => setView("login")}
          className="text-white/70 hover:text-white text-xs font-light tracking-[0.25em] uppercase transition-colors"
        >
          Sign In
        </button>
      </nav>

      {/* Main content */}
      <div className="relative z-10 flex min-h-[calc(100vh-100px)] items-center">
        {/* Left side — branding */}
        <div className="flex-1 flex flex-col items-center justify-center px-16 select-none">
          <h1
            className="text-white font-extralight text-5xl md:text-6xl mb-3"
            style={{ letterSpacing: "0.35em" }}
          >
            anomea.vip
          </h1>
          <p
            className="text-white/50 font-light text-xs"
            style={{ letterSpacing: "0.35em" }}
          >
            A CLOSER CIRCLE
          </p>
        </div>

        {/* Right side — form card */}
        <div className="flex items-center justify-center px-6 md:px-16 py-10 w-full max-w-[520px]">
          <div className="glass-card rounded-2xl w-full p-10">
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
      <div className="relative z-10 flex items-center justify-between px-10 pb-8">
        <div className="flex items-center gap-8">
          <span className="text-white/35 text-[10px] tracking-[0.2em] uppercase font-light">
            People
          </span>
          <span className="w-8 h-px bg-white/20" />
          <span className="text-white/35 text-[10px] tracking-[0.2em] uppercase font-light">
            Ideas
          </span>
          <span className="w-8 h-px bg-white/20" />
          <span className="text-white/35 text-[10px] tracking-[0.2em] uppercase font-light">
            Opportunities
          </span>
        </div>
        <span className="text-white/35 text-[10px] tracking-[0.2em] uppercase font-light">
          By Invitation Only
        </span>
      </div>
    </div>
  );
}
