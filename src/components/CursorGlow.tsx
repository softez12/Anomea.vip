"use client";

import { useEffect, useRef } from "react";

/**
 * A soft halo of the site accent colour that lazily follows the cursor.
 * One rAF loop, transform-only writes — cheap on any device. Desktop only.
 */
export default function CursorGlow({ ring = false, glow = true, intensity = 100, sparkles = false }: { ring?: boolean; glow?: boolean; intensity?: number; sparkles?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const poolRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const pool = poolRef.current;
    if (!el) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    let tx = -400, ty = -400;
    let x = -400, y = -400;
    let raf = 0;
    let shown = false;

    let sparkIdx = 0;
    let lastSpark = 0;
    const onMove = (e: MouseEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      if (sparkles && pool && pool.children.length && performance.now() - lastSpark > 90) {
        lastSpark = performance.now();
        const el2 = pool.children[sparkIdx++ % pool.children.length] as HTMLElement;
        el2.style.left = `${tx}px`;
        el2.style.top = `${ty}px`;
        const dx = (Math.random() - 0.5) * 56;
        const dy = -(16 + Math.random() * 30);
        const rot = (Math.random() - 0.5) * 120;
        el2.animate(
          [
            { transform: "translate(-50%, -50%) scale(0.5) rotate(0deg)", opacity: 0 },
            { opacity: 1, offset: 0.3 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1.15) rotate(${rot}deg)`, opacity: 0 },
          ],
          { duration: 620 + Math.random() * 260, easing: "ease-out" }
        );
      }
      if (!shown) {
        shown = true;
        x = tx;
        y = ty;
        el.style.opacity = glow ? String(Math.max(0.15, Math.min(1, intensity / 100))) : "0";
      }
    };
    let rx = -100, ry = -100;
    const ringEl = ringRef.current;
    const tick = () => {
      // Skip style writes once settled — idle cursor costs ~nothing.
      const dx = tx - x, dy = ty - y;
      if (Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4) {
        x += dx * 0.08;
        y += dy * 0.08;
        el.style.transform = `translate3d(${Math.round(x - 170)}px, ${Math.round(y - 170)}px, 0)`;
      }
      if (ringEl) {
        const rdx = tx - rx, rdy = ty - ry;
        if (Math.abs(rdx) > 0.3 || Math.abs(rdy) > 0.3) {
          rx += rdx * 0.35;
          ry += rdy * 0.35;
          ringEl.style.transform = `translate3d(${Math.round(rx - 16)}px, ${Math.round(ry - 16)}px, 0)`;
        }
        ringEl.style.opacity = shown ? "1" : "0";
      }
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(raf);
    };
  }, [glow, intensity, sparkles]);

  return (
    <>
    {sparkles && (
      <div ref={poolRef} aria-hidden className="pointer-events-none fixed inset-0 z-[1] overflow-hidden">
        {["✨", "⭐", "💫", "✨", "⭐", "💫", "✨", "⭐", "💫", "✨"].map((em, i) => (
          <span key={i} className="absolute text-[11px] opacity-0 will-change-transform">
            {em}
          </span>
        ))}
      </div>
    )}
    {ring && (
      <div
        ref={ringRef}
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[61] h-8 w-8 rounded-full border-2 opacity-0 transition-opacity duration-300"
        style={{
          borderColor: "color-mix(in srgb, var(--acc1) 75%, transparent)",
          boxShadow: "0 0 14px -2px var(--acc1), inset 0 0 10px -4px var(--acc1)",
          willChange: "transform",
        }}
      />
    )}
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[1] h-[340px] w-[340px] rounded-full opacity-0 transition-opacity duration-700"
      style={{
        background:
          "radial-gradient(circle, color-mix(in srgb, var(--acc1) 15%, transparent) 0%, color-mix(in srgb, var(--acc2) 6%, transparent) 45%, transparent 70%)",
        willChange: "transform",
      }}
    />
    </>
  );
}
