"use client";

import { useState } from "react";

interface Props {
  onSuccess: () => void;
  onSwitchToLogin: () => void;
}

export default function RegisterForm({ onSuccess, onSwitchToLogin }: Props) {
  const [step, setStep] = useState<"invite" | "details">("invite");
  const [inviteCode, setInviteCode] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleContinue = async () => {
    if (!inviteCode.trim()) {
      setError("Введите код приглашения");
      return;
    }
    setStep("details");
    setError("");
  };

  const handleRegister = async () => {
    if (!username.trim() || !password.trim()) {
      setError("Заполните все поля");
      return;
    }
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteCode, username, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Не удалось создать аккаунт");
      } else {
        onSuccess();
      }
    } catch {
      setError("Ошибка соединения. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fade-in">
      <h2
        className="text-white text-center font-extralight text-3xl mb-2"
        style={{ letterSpacing: "0.3em" }}
      >
        ВОЙТИ В КРУГ
      </h2>
      <p
        className="text-white/40 text-center text-xs font-light mb-8"
        style={{ letterSpacing: "0.15em" }}
      >
        Доступ только по приглашению
      </p>

      {step === "invite" ? (
        <>
          <div className="relative mb-3">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
              </svg>
            </span>
            <input
              type="text"
              placeholder="Код приглашения"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleContinue()}
              className="input-dark w-full rounded-xl px-4 py-4 pl-11 text-sm"
            />
          </div>

          {error && (
            <p className="text-red-400 text-xs text-center mb-3">{error}</p>
          )}

          <button
            onClick={handleContinue}
            className="btn-primary w-full rounded-xl py-4 text-xs font-light tracking-[0.25em] uppercase mb-4"
          >
            Далее
          </button>

          <div className="flex items-center gap-4 mb-4">
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-white/30 text-xs tracking-[0.15em]">ИЛИ</span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          <button
            onClick={onSwitchToLogin}
            className="btn-ghost w-full rounded-xl py-4 text-xs font-light tracking-[0.2em] uppercase"
          >
            У меня уже есть аккаунт
          </button>
        </>
      ) : (
        <>
          <div className="mb-3">
            <input
              type="text"
              placeholder="Выберите имя пользователя"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="input-dark w-full rounded-xl px-4 py-4 text-sm"
            />
          </div>

          <div className="mb-4">
            <input
              type="password"
              placeholder="Создайте пароль"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleRegister()}
              className="input-dark w-full rounded-xl px-4 py-4 text-sm"
            />
          </div>

          {error && (
            <p className="text-red-400 text-xs text-center mb-3">{error}</p>
          )}

          <button
            onClick={handleRegister}
            disabled={loading}
            className="btn-primary w-full rounded-xl py-4 text-xs font-light tracking-[0.25em] uppercase mb-4 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Создание...
              </>
            ) : (
              "Создать аккаунт"
            )}
          </button>

          <button
            onClick={() => { setStep("invite"); setError(""); }}
            className="btn-ghost w-full rounded-xl py-4 text-xs font-light tracking-[0.2em] uppercase"
          >
            Назад
          </button>
        </>
      )}
    </div>
  );
}
