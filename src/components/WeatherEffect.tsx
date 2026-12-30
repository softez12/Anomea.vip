"use client";

import { useEffect, useRef } from "react";
import type { Weather } from "@/lib/appearance";

/**
 * Full-screen snow or rain on a canvas. Pointer-events are off, the loop
 * pauses automatically when the tab is hidden (rAF), and heavy pet/snow
 * counts scale with viewport width. Disabled under prefers-reduced-motion.
 */
export default function WeatherEffect({ type }: { type: Weather }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (type === "none") return;
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let raf = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    interface Flake { x: number; y: number; r: number; s: number; phase: number; sway: number }
    interface Drop { x: number; y: number; len: number; s: number }
    let flakes: Flake[] = [];
    let drops: Drop[] = [];

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const snowCount = Math.min(180, Math.floor(w / 9));
      const rainCount = Math.min(220, Math.floor(w / 6));
      flakes = Array.from({ length: snowCount }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.8 + Math.random() * 2.2,
        s: 0.4 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
        sway: 0.4 + Math.random() * 1.2,
      }));
      drops = Array.from({ length: rainCount }, () => ({
        x: Math.random() * (w + 200) - 100,
        y: Math.random() * h,
        len: 12 + Math.random() * 18,
        s: 9 + Math.random() * 7,
      }));
    };

    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      if (type === "snow") {
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        const t = performance.now() / 1000;
        for (const f of flakes) {
          f.y += f.s;
          f.x += Math.sin(t * f.sway + f.phase) * 0.35;
          if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
          if (f.x > w + 4) f.x = -4;
          if (f.x < -4) f.x = w + 4;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.strokeStyle = "rgba(174,194,255,0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const d of drops) {
          d.y += d.s;
          d.x -= d.s * 0.18;
          if (d.y > h + 24) { d.y = -24; d.x = Math.random() * (w + 200) - 100; }
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - d.len * 0.18, d.y + d.len);
        }
        ctx.stroke();
      }
      raf = requestAnimationFrame(tick);
    };

    resize();
    raf = requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [type]);

  if (type === "none") return null;
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-40" />;
}
