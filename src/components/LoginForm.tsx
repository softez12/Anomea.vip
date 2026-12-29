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
      setError("All fields are required");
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
        setError(data.error || "Login failed");
      } else {
        onSuccess(data.isAdmin);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h2
        className="text-white text-center font-extralight text-3xl mb-2"
        style={{ letterSpacing: "0.3em" }}
      >
        SIGN IN
      </h2>
      <p
        className="text-white/40 text-center text-xs font-light mb-8"
        style={{ letterSpacing: "0.15em" }}
      >
        Welcome back to the circle
      </p>

      <div className="mb-3">
        <input
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="input-dark w-full rounded-xl px-4 py-4 text-sm"
        />
      </div>

      <div className="mb-4">
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleLogin()}
          className="input-dark w-full rounded-xl px-4 py-4 text-sm"
        />
      </div>

      {error && (
        <p className="text-red-400 text-xs text-center mb-3">{error}</p>
      )}

      <button
        onClick={handleLogin}
        disabled={loading}
        className="w-full bg-white text-black font-light text-xs tracking-[0.25em] uppercase py-4 rounded-xl hover:bg-white/90 transition-colors mb-4 disabled:opacity-60"
      >
        {loading ? "Signing In..." : "Sign In"}
      </button>

      <div className="flex items-center gap-4 mb-4">
        <div className="flex-1 h-px bg-white/10" />
        <span className="text-white/30 text-xs tracking-[0.15em]">OR</span>
        <div className="flex-1 h-px bg-white/10" />
      </div>

      <button
        onClick={onSwitchToRegister}
        className="w-full border border-white/15 text-white/60 font-light text-xs tracking-[0.2em] uppercase py-4 rounded-xl hover:border-white/30 hover:text-white/80 transition-colors"
      >
        Join With Invite Code
      </button>
    </div>
  );
}
