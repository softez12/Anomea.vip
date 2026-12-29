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

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Не удалось войти");
      } else {
        onSuccess(data.isAdmin);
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
        ВОЙТИ
      </h2>
      <p
        className="text-white/40 text-center text-xs font-light mb-8"
        style={{ letterSpacing: "0.15em" }}
      >
        С возвращением в круг
      </p>

      <div className="mb-3">
        <input
          type="text"
          placeholder="Имя пользователя"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          className="input-dark w-full rounded-xl px-4 py-4 text-sm"
        />
      </div>

      <div className="mb-4">
        <input
          type="password"
          placeholder="Пароль"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleLogin()}
          autoComplete="current-password"
          className="input-dark w-full rounded-xl px-4 py-4 text-sm"
        />
      </div>

      {error && (
        <p className="text-red-400 text-xs text-center mb-3">{error}</p>
      )}

      <button
        onClick={handleLogin}
        disabled={loading}
        className="btn-primary w-full rounded-xl py-4 text-xs font-light tracking-[0.25em] uppercase mb-4 flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Вход...
          </>
        ) : (
          "Войти"
        )}
      </button>

      <div className="flex items-center gap-4 mb-4">
        <div className="flex-1 h-px bg-white/10" />
        <span className="text-white/30 text-xs tracking-[0.15em]">ИЛИ</span>
        <div className="flex-1 h-px bg-white/10" />
      </div>

      <button
        onClick={onSwitchToRegister}
        className="btn-ghost w-full rounded-xl py-4 text-xs font-light tracking-[0.2em] uppercase"
      >
        Присоединиться по коду
      </button>
    </div>
  );
}
