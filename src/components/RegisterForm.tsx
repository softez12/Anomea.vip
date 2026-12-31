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
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  const handleContinue = () => {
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
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Не удалось создать аккаунт");
      } else {
        onSuccess();
      }
    } catch {
      setError("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div key={step} className="fade-in">
      <h2 className="mb-2 text-2xl font-light tracking-[0.1em]">{step === "invite" ? "Регистрация" : "Создание аккаунта"}</h2>
      <p className="mb-8 text-sm text-[#958ea5]">
        {step === "invite" ? "Введите код приглашения для доступа." : "Придумайте имя пользователя и пароль."}
      </p>

      {step === "invite" ? (
        <>
          <input
            type="text"
            placeholder="Код приглашения"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleContinue()}
            className="field w-full px-4 py-3.5 text-sm tracking-widest"
          />
          {error && <p className="mt-4 text-center text-xs text-[#c48b80]">{error}</p>}
          <button onClick={handleContinue} className="btn btn-primary mt-6 w-full py-3.5 uppercase tracking-[0.2em]">
            Далее
          </button>
          <button
            onClick={onSwitchToLogin}
            className="mt-6 w-full text-center text-xs text-[#958ea5] transition-colors hover:text-[#f5f2fb]"
          >
            У меня уже есть аккаунт
          </button>
        </>
      ) : (
        <>
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Имя пользователя"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="field w-full px-4 py-3.5 text-sm"
            />
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Пароль (от 6 символов)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => setCapsLock(e.getModifierState?.("CapsLock") ?? false)}
                onKeyUp={(e) => setCapsLock(e.getModifierState?.("CapsLock") ?? false)}
                autoComplete="new-password"
                className="field w-full px-4 py-3.5 pr-20 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#958ea5] transition-colors hover:text-white"
              >
                {showPassword ? "Скрыть" : "Показать"}
              </button>
            </div>
            {capsLock && <p className="text-[11px] text-amber-300">Нажат Caps Lock</p>}
          </div>
          {error && <p className="mt-4 text-center text-xs text-[#c48b80]">{error}</p>}
          <button
            onClick={handleRegister}
            disabled={loading}
            className="btn btn-primary mt-6 w-full py-3.5 uppercase tracking-[0.2em]"
          >
            {loading ? "Создание..." : "Создать аккаунт"}
          </button>
          <button
            onClick={() => {
              setStep("invite");
              setError("");
            }}
            className="mt-6 w-full text-center text-xs text-[#958ea5] transition-colors hover:text-[#f5f2fb]"
          >
            Назад
          </button>
        </>
      )}
    </div>
  );
}
