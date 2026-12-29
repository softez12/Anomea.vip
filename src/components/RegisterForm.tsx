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
      setError("Please enter an invite code");
      return;
    }
    setStep("details");
    setError("");
  };

  const handleRegister = async () => {
    if (!username.trim() || !password.trim()) {
      setError("All fields are required");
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
        setError(data.error || "Registration failed");
      } else {
        onSuccess();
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
        JOIN ANOMEA
      </h2>
      <p
        className="text-white/40 text-center text-xs font-light mb-8"
        style={{ letterSpacing: "0.15em" }}
      >
        Access by invitation only
      </p>

      {step === "invite" ? (
        <>
          <div className="relative mb-4">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
              </svg>
            </span>
            <input
              type="text"
              placeholder="Invite code"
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
            className="w-full bg-white text-black font-light text-xs tracking-[0.25em] uppercase py-4 rounded-xl hover:bg-white/90 transition-colors mb-4"
          >
            Continue
          </button>

          <div className="flex items-center gap-4 mb-4">
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-white/30 text-xs tracking-[0.15em]">OR</span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          <button
            onClick={onSwitchToLogin}
            className="w-full border border-white/15 text-white/60 font-light text-xs tracking-[0.2em] uppercase py-4 rounded-xl hover:border-white/30 hover:text-white/80 transition-colors"
          >
            I Already Have An Account
          </button>
        </>
      ) : (
        <>
          <div className="mb-3">
            <input
              type="text"
              placeholder="Choose a username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="input-dark w-full rounded-xl px-4 py-4 text-sm"
            />
          </div>

          <div className="mb-4">
            <input
              type="password"
              placeholder="Create a password"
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
            className="w-full bg-white text-black font-light text-xs tracking-[0.25em] uppercase py-4 rounded-xl hover:bg-white/90 transition-colors mb-4 disabled:opacity-60"
          >
            {loading ? "Creating Account..." : "Create Account"}
          </button>

          <button
            onClick={() => { setStep("invite"); setError(""); }}
            className="w-full border border-white/15 text-white/60 font-light text-xs tracking-[0.2em] uppercase py-4 rounded-xl hover:border-white/30 hover:text-white/80 transition-colors"
          >
            Back
          </button>
        </>
      )}
    </div>
  );
}
