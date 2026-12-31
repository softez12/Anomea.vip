"use client";

import { useState } from "react";

interface Props {
  onSuccess: (isAdmin: boolean) => void;
  onSwitchToRegister: () => void;
}

export default function LoginForm({ onSuccess, onSwitchToRegister }: Props) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      setError("Заполните все поля");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Не удалось войти");
      } else {
        onSuccess(Boolean(data.isAdmin));
      }
    } catch {
      setError("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fade-in">
      <h2 className="mb-2 text-2xl font-light tracking-[0.1em]">Войти</h2>
      <p className="mb-8 text-sm text-[#958ea5]">Введите данные своего аккаунта.</p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleLogin();
        }}
      >
      <div className="space-y-3">
        <input
          type="text"
          placeholder="Имя пользователя"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          autoFocus
          className="field w-full px-4 py-3.5 text-sm"
        />
        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            placeholder="Пароль"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => setCapsLock(e.getModifierState?.("CapsLock") ?? false)}
            onKeyUp={(e) => setCapsLock(e.getModifierState?.("CapsLock") ?? false)}
            autoComplete="current-password"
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
        type="submit"
        disabled={loading || !username.trim() || !password}
        className="btn btn-primary mt-6 w-full py-3.5 uppercase tracking-[0.2em]"
      >
        {loading ? "Вход..." : "Войти"}
      </button>
      </form>

      <button
        onClick={onSwitchToRegister}
        className="mt-6 w-full text-center text-xs text-[#958ea5] transition-colors hover:text-[#f5f2fb]"
      >
        Нет аккаунта? Присоединиться по коду
      </button>
    </div>
  );
}
