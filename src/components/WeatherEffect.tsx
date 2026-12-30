"use client";

import { useEffect, useRef } from "react";
import type { Weather } from "@/lib/appearance";

/**
 * Full-screen snow or rain on a canvas — deliberately calm:
 * frame-rate-independent speeds (dt-based, so 120Hz monitors don't make
 * the weather fall twice as fast), per-flake softness for snow, and a
 * gentle low-alpha rain. Intensity (30–150%) scales density.
 */
export default function WeatherEffect({ type, intensity = 100 }: { type: Weather; intensity?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (type === "none") return;
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const scale = Math.min(1.5, Math.max(0.3, intensity / 100));
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = performance.now();
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    interface Flake { x: number; y: number; r: number; vy: number; phase: number; sway: number; a: number }
    interface Drop { x: number; y: number; len: number; vy: number }
    interface Star { x: number; y: number; r: number; phase: number; speed: number; big: boolean }
    let flakes: Flake[] = [];
    let drops: Drop[] = [];
    let stars: Star[] = [];

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const snowCount = Math.floor(Math.min(230, Math.floor(w / 6.5)) * scale);
      const rainCount = Math.floor(Math.min(170, Math.floor(w / 8)) * scale);
      flakes = Array.from({ length: snowCount }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.7 + Math.random() * 2.1,
        vy: 16 + Math.random() * 34, // px per second — a calm drift
        phase: Math.random() * Math.PI * 2,
        sway: 0.3 + Math.random() * 0.8,
        a: 0.25 + Math.random() * 0.6,
      }));
      drops = Array.from({ length: rainCount }, () => ({
        x: Math.random() * (w + 160) - 80,
        y: Math.random() * h,
        len: 10 + Math.random() * 10,
        vy: 270 + Math.random() * 150, // px per second — a soft drizzle
      }));
      const starCount = Math.floor(Math.min(240, Math.floor(w / 6)) * scale);
      stars = Array.from({ length: starCount }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.6 + Math.random() * 1.5,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 1.3,
        big: Math.random() < 0.08,
      }));
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      if (type === "snow") {
        ctx.fillStyle = "#ffffff";
        const t = now / 1000;
        for (const f of flakes) {
          f.y += f.vy * dt;
          f.x += Math.sin(t * f.sway + f.phase) * 12 * dt + 3 * dt; // gentle sway + tiny drift
          if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
          if (f.x > w + 4) f.x = -4;
          if (f.x < -4) f.x = w + 4;
          ctx.globalAlpha = f.a;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (type === "stars") {
        const t = now / 1000;
        for (const st of stars) {
          const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * st.speed + st.phase));
          ctx.globalAlpha = tw;
          ctx.fillStyle = st.big ? "#dbeafe" : "#ffffff";
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.big ? st.r * 1.8 : st.r, 0, Math.PI * 2);
          ctx.fill();
          if (st.big) {
            // tiny four-point sparkle on the brightest stars
            ctx.strokeStyle = "rgba(219,234,254,0.5)";
            ctx.lineWidth = 1;
            const L = st.r * 4 * tw;
            ctx.beginPath();
            ctx.moveTo(st.x - L, st.y); ctx.lineTo(st.x + L, st.y);
            ctx.moveTo(st.x, st.y - L); ctx.lineTo(st.x, st.y + L);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
      } else {
        ctx.strokeStyle = "rgba(174,194,255,0.34)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const d of drops) {
          d.y += d.vy * dt;
          d.x -= d.vy * 0.12 * dt;
          if (d.y > h + 24) { d.y = -24; d.x = Math.random() * (w + 160) - 80; }
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - d.len * 0.12, d.y + d.len);
        }
        ctx.stroke();
      }
      raf = requestAnimationFrame(tick);
    };

    resize();
    last = performance.now();
    raf = requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [type, intensity]);

  if (type === "none") return null;
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-40" />;
}
