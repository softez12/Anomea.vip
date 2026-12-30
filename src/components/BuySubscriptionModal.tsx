"use client";

import { useState } from "react";
import { PLANS, formatPrice } from "@/lib/plans";

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function BuySubscriptionModal({ open, onClose, onSuccess }: Props) {
  const [selected, setSelected] = useState("quarter");
  const [buying, setBuying] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  if (!open) return null;

  const plan = PLANS.find((p) => p.id === selected) || PLANS[1];

  const handleBuy = async () => {
    setBuying(true);
    setError("");
    try {
      const res = await fetch("/api/subscription/buy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: plan.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Не удалось оформить подписку");
        return;
      }
      setDone(true);
      onSuccess();
    } catch {
      setError("Нет соединения. Попробуйте ещё раз.");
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <button aria-label="Закрыть" onClick={handleClose} className="fade-in absolute inset-0 bg-black/60" />

      <div className="pop-in card relative w-full max-w-lg p-7 md:p-8">
        {done ? (
          <div className="py-6 text-center fade-in">
            <p className="label mb-4">Готово</p>
            <h3 className="mb-3 text-2xl font-light tracking-[0.1em]">Подписка активна</h3>
            <p className="mb-8 text-sm text-[#8f897d]">Тариф «{plan.name}» оформлен. Приятного пользования.</p>
            <button onClick={handleClose} className="btn btn-primary px-8 py-3 uppercase tracking-[0.2em]">
              Закрыть
            </button>
          </div>
        ) : (
          <>
            <div className="mb-6 flex items-start justify-between">
              <div>
                <p className="label mb-2">Подписка</p>
                <h3 className="text-2xl font-light tracking-[0.1em]">Выберите тариф</h3>
              </div>
              <button
                onClick={handleClose}
                aria-label="Закрыть"
                className="btn btn-ghost h-9 w-9 rounded-full p-0 text-base"
              >
                ×
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {PLANS.map((p) => {
                const isSelected = p.id === selected;
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelected(p.id)}
                    className={`rounded-2xl border p-4 text-left transition-colors ${
                      isSelected
                        ? "border-[#c9b99a]/60 bg-[#c9b99a]/[0.07]"
                        : "border-[#ece6db]/10 hover:border-[#ece6db]/25"
                    }`}
                  >
                    <p className="text-xs text-[#8f897d]">{p.name}</p>
                    <p className="mt-2 text-xl font-light">{formatPrice(p.price)}</p>
                    {p.oldPrice && (
                      <p className="mt-0.5 text-[11px] text-[#8f897d] line-through">{formatPrice(p.oldPrice)}</p>
                    )}
                    {p.popular && <p className="label mt-3 text-[#c9b99a]">Выгодно</p>}
                  </button>
                );
              })}
            </div>

            <ul className="mt-6 space-y-2 text-sm text-[#8f897d]">
              {plan.features.map((f) => (
                <li key={f} className="flex gap-2">
                  <span className="text-[#c9b99a]">—</span>
                  {f}
                </li>
              ))}
            </ul>

            {error && <p className="mt-4 text-center text-xs text-[#c48b80]">{error}</p>}

            <button
              onClick={handleBuy}
              disabled={buying}
              className="btn btn-primary mt-7 w-full py-3.5 uppercase tracking-[0.2em]"
            >
              {buying ? "Оформление..." : `Оплатить ${formatPrice(plan.price)}`}
            </button>
            <p className="mt-4 text-center text-[11px] text-[#8f897d]/70">
              Демо-режим: оплата не списывается, подписка активируется сразу
            </p>
          </>
        )}
      </div>
    </div>
  );
}
