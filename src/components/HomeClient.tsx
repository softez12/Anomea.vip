"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import RegisterForm from "./RegisterForm";
import LoginForm from "./LoginForm";

export default function HomeClient() {
  const [view, setView] = useState<"join" | "login">("join");
  const router = useRouter();

  const handleSuccess = (isAdmin: boolean) => {
    router.push(isAdmin ? "/admin" : "/dashboard");
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between px-6 py-7 md:px-12">
        <span className="text-sm tracking-[0.35em] text-[#ece6db]/80">ANOMEA</span>
        <button
          onClick={() => setView("login")}
          className="btn btn-ghost rounded-full px-5 py-2 text-xs tracking-[0.2em] uppercase"
        >
          Войти
        </button>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 pb-16">
        <div className="grid w-full max-w-5xl items-center gap-16 md:grid-cols-2">
          <div className="fade-up hidden md:block">
            <p className="label mb-6">Только по приглашению</p>
            <h1 className="text-5xl font-light leading-tight tracking-[0.04em] text-[#ece6db]">
              Ближе
              <br />
              к кругу
            </h1>
            <p className="mt-8 max-w-sm text-sm leading-relaxed text-[#8f897d]">
              Закрытое сообщество людей, идей и возможностей. Тихое место для тех, кто выбирает
              качество и близость.
            </p>
          </div>

          <div className="fade-up delay-100 card mx-auto w-full max-w-md p-8 md:p-10">
            {view === "join" ? (
              <RegisterForm
                onSuccess={() => handleSuccess(false)}
                onSwitchToLogin={() => setView("login")}
              />
            ) : (
              <LoginForm onSuccess={handleSuccess} onSwitchToRegister={() => setView("join")} />
            )}
          </div>
        </div>
      </main>

      <footer className="px-6 py-6 text-center md:px-12">
        <span className="label">Люди · Идеи · Возможности</span>
      </footer>
    </div>
  );
}
