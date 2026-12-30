"use client";

import { useState } from "react";
import { PLANS, formatPrice, type Plan } from "@/lib/plans";

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function BuySubscriptionModal({ open, onClose, onSuccess }: Props) {
  const [selected, setSelected] = useState<string>("quarter");
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  if (!open) return null;

  const plan: Plan = PLANS.find((p) => p.id === selected) || PLANS[1];

  const handleBuy = async () => {
    setBuying(true);
    setError("");
    try {
      const res = await fetch("/api/subscription/buy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: plan.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Не удалось оформить подписку");
        return;
      }
      setDone(true);
      onSuccess();
    } catch {
      setError("Ошибка соединения. Попробуйте ещё раз.");
    } finally {
      setBuying(false);
    }
  };

  const handleClose = () => {
    setDone(false);
    setError("");
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
    >
      {/* Backdrop */}
      <button
        aria-label="Закрыть"
        onClick={handleClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm fade-in"
      />

      <div className="glass-strong pop-in relative w-full max-w-2xl rounded-3xl p-6 md:p-8 glow-violet max-h-[90vh] overflow-y-auto">
        {done ? (
          <div className="py-8 text-center fade-in">
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-400/40">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path className="check-draw" d="M20 6L9 17l-5-5" />
              </svg>
            </div>
            <h3 className="text-white text-2xl font-extralight tracking-[0.2em] uppercase mb-2">
              Подписка активна
            </h3>
            <p className="text-white/50 text-sm font-light mb-8">
              Тариф «{plan.name}» оформлен. Доступ продлён — приятного пользования кругом!
            </p>
            <button
              onClick={handleClose}
              className="btn-primary rounded-xl px-8 py-3.5 text-xs font-medium tracking-[0.25em] uppercase"
            >
              Отлично
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between mb-1">
              <div>
                <p className="text-violet-300/80 text-[10px] tracking-[0.35em] uppercase mb-2">
                  Подписка anomea.vip
                </p>
                <h3 className="text-white text-2xl md:text-3xl font-extralight tracking-[0.15em] uppercase">
                  Купить подписку
                </h3>
              </div>
              <button
                onClick={handleClose}
                aria-label="Закрыть"
                className="btn-ghost rounded-full w-9 h-9 flex items-center justify-center shrink-0"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <p className="text-white/40 text-sm font-light mb-7">
              Выберите тариф — доступ продлится сразу после оформления.
            </p>

            <div className="grid gap-3 sm:grid-cols-3 mb-6">
              {PLANS.map((p) => {
                const isSelected = p.id === selected;
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelected(p.id)}
                    className={`relative rounded-2xl border p-5 text-left transition-all ${
                      isSelected
                        ? "border-violet-400/70 bg-violet-500/10 glow-violet"
                        : "border-white/10 bg-white/[0.03] hover:border-white/25"
                    }`}
                  >
                    {p.popular && (
                      <span className="absolute -top-2.5 left-4 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 px-2.5 py-0.5 text-[9px] tracking-[0.15em] uppercase text-white">
                        Популярный
                      </span>
                    )}
                    <p className="text-white/50 text-[10px] tracking-[0.2em] uppercase mb-1">
                      {p.name}
                    </p>
                    <p className="text-white text-2xl font-extralight mb-1">
                      {formatPrice(p.price)}
                    </p>
                    {p.oldPrice && (
                      <p className="text-white/30 text-xs line-through mb-2">
                        {formatPrice(p.oldPrice)}
                      </p>
                    )}
                    <ul className="space-y-1.5 mt-2">
                      {p.features.map((f) => (
                        <li key={f} className="flex gap-1.5 text-white/55 text-[11px] font-light leading-snug">
                          <span className="text-violet-300 mt-0.5">✓</span>
                          {f}
                        </li>
                      ))}
                    </ul>
                    <span
                      className={`mt-4 flex h-5 w-5 items-center justify-center rounded-full border ${
                        isSelected ? "border-violet-300 bg-violet-500" : "border-white/25"
                      }`}
                    >
                      {isSelected && (
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                          <path d="M20 6L9 17l-5-5" />
                        </svg>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            {error && <p className="text-red-400 text-xs text-center mb-4">{error}</p>}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={handleBuy}
                disabled={buying}
                className="btn-gradient flex-1 rounded-xl py-4 text-xs font-medium tracking-[0.25em] uppercase flex items-center justify-center gap-2"
              >
                {buying ? (
                  <>
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Оформление...
                  </>
                ) : (
                  <>Оплатить {formatPrice(plan.price)}</>
                )}
              </button>
              <button
                onClick={handleClose}
                className="btn-ghost rounded-xl px-8 py-4 text-xs font-light tracking-[0.2em] uppercase"
              >
                Отмена
              </button>
            </div>
            <p className="text-white/25 text-[10px] text-center mt-4 tracking-[0.1em]">
              Демо-оплата: подписка активируется мгновенно, без списания средств
            </p>
          </>
        )}
      </div>
    </div>
  );
}
