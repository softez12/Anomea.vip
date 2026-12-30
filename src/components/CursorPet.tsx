"use client";

import { useEffect, useRef, useState } from "react";

const MEMES = [
  "ква! 🐸",
  "gg 👌",
  "катка? 🎮",
  "дай муху 🪰",
  "топ-1 🏆",
  "ням-ням 🍰",
  "ez katka 😎",
  "кваква 🐸💚",
  "лут где? 👀",
  "мем дня: я 🐸",
];

const FLEE_PHRASES = ["Ква! 😾", "Эй! Не тыккай! 🐸", "Убегаю! 💨", "Руки прочь! 🙈"];

/**
 * The frog pet lives its own life behind the cursor:
 *  - trails the mouse with lag, bobbing and leaning into movement,
 *  - dashes away when the cursor gets close/fast or when clicked nearby,
 *  - every so often a fly appears — the pet hops and eats it,
 *  - and it drags little meme speech bubbles ("ква!", "gg", …).
 * All animation runs in one rAF loop on refs (no per-frame React renders);
 * only the bubble text/fly visibility use light state updates.
 */
export default function CursorPet({ enabled }: { enabled: boolean }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const flyRef = useRef<HTMLDivElement>(null);
  const [supported, setSupported] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setSupported(fine.matches);
    update();
    fine.addEventListener("change", update);
    return () => fine.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!enabled || !supported) return;
    const outer = outerRef.current;
    const inner = innerRef.current;
    const fly = flyRef.current;
    if (!outer || !inner) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let tx = -200, ty = -200; // cursor target
    let x = -200, y = -200; // pet position (lags behind)
    let vx = 0, vy = 0;
    let dir = 1;
    let visible = false;
    let raf = 0;
    let lastT = performance.now();
    let lastMouseT = performance.now();
    let prevTx = -200, prevTy = -200;
    let mouseSpeed = 0;

    // Pet "brain" timers (ms timestamps)
    let fleeUntil = 0;
    let fleeX = 0, fleeY = 0;
    let eatAt = performance.now() + 5000 + Math.random() * 6000;
    let flyUntil = 0;
    let hopStart = 0;
    let memeAt = performance.now() + 4000;
    let bubbleUntil = 0;
    let zoomAt = performance.now() + 18000 + Math.random() * 12000;
    let zoomUntil = 0;
    let zoomX = 0, zoomY = 0;
    let memeIdx = 0;

    const say = (text: string, ms: number) => {
      setBubble(text);
      bubbleUntil = performance.now() + ms;
    };
    const hideFly = () => { if (fly) fly.style.opacity = "0"; };

    const fleeFrom = (px: number, py: number, now: number) => {
      const ang = Math.random() * Math.PI * 2;
      const dist = 160 + Math.random() * 140;
      fleeX = Math.min(window.innerWidth - 80, Math.max(40, px + Math.cos(ang) * dist));
      fleeY = Math.min(window.innerHeight - 80, Math.max(40, py + Math.sin(ang) * dist));
      fleeUntil = now + 1300;
      say(FLEE_PHRASES[Math.floor(Math.random() * FLEE_PHRASES.length)], 1400);
    };

    const onMove = (e: MouseEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      lastMouseT = performance.now();
      if (!visible) {
        visible = true;
        x = tx;
        y = ty;
        outer.style.opacity = "1";
      }
    };
    const onLeave = () => {
      visible = false;
      outer.style.opacity = "0";
    };
    const onDown = (e: MouseEvent) => {
      const d = Math.hypot(e.clientX - x, e.clientY - y);
      if (d < 110) fleeFrom(e.clientX, e.clientY, performance.now());
    };

    const tick = (now: number) => {
      const dt = Math.min(50, now - lastT);
      lastT = now;

      // cursor speed (px/s) for the "too close, too fast" flee reaction
      mouseSpeed = dt > 0 ? (Math.hypot(tx - prevTx, ty - prevTy) / dt) * 1000 : 0;
      prevTx = tx;
      prevTy = ty;

      const distToCursor = Math.hypot(tx - x, ty - y);
      if (!reduced && now < fleeUntil) {
        // dashing away somewhere random
      } else if (!reduced && distToCursor < 64 && mouseSpeed > 700) {
        fleeFrom(tx, ty, now);
      }

      // pick the current target: flee point > zoomies point > fly > cursor
      let gx = tx + 16;
      let gy = ty + 14;
      let follow = 0.13;
      if (now < fleeUntil) {
        gx = fleeX; gy = fleeY; follow = 0.22;
      } else if (!reduced && now < zoomUntil) {
        gx = zoomX; gy = zoomY; follow = 0.16;
      } else if (!reduced && fly && now < flyUntil) {
        gx = x + (fly.offsetLeft || 40); gy = y + (fly.offsetTop || -30); follow = 0.2;
      }

      const px = x, py = y;
      x += (gx - x) * follow;
      y += (gy - y) * follow;
      vx = dt > 0 ? ((x - px) / dt) * 1000 : 0;
      vy = dt > 0 ? ((y - py) / dt) * 1000 : 0;
      if (Math.abs(vx) > 30) dir = vx > 0 ? 1 : -1;

      // hop when eating the fly
      let hop = 0;
      if (hopStart) {
        const t = (now - hopStart) / 420;
        if (t >= 1) hopStart = 0;
        else hop = -Math.sin(t * Math.PI) * 16;
      }
      const speed = Math.hypot(vx, vy);
      const bob = reduced ? 0 : Math.sin(now / 260) * Math.min(4, 1 + speed / 220);
      const squash = reduced ? 1 : Math.max(0.82, 1 - Math.min(0.18, speed / 6000));
      const tilt = reduced ? 0 : Math.max(-10, Math.min(10, vx / 90));

      outer.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      inner.style.transform = `scaleX(${dir}) rotate(${tilt * dir}deg) scale(1, ${squash}) translateY(${bob + hop}px)`;

      // ── brain: eat flies ──
      if (!reduced && now >= eatAt && !flyUntil) {
        if (fly) {
          fly.style.left = `${30 + Math.random() * 50}px`;
          fly.style.top = `${-34 - Math.random() * 16}px`;
          fly.style.opacity = "1";
        }
        flyUntil = now + 1600;
        eatAt = now + 14000 + Math.random() * 16000;
      }
      if (flyUntil && now >= flyUntil) {
        flyUntil = 0;
        hideFly();
        hopStart = now;
        say("ням! 🪰😋", 1500);
      }

      // ── brain: meme bubbles ──
      if (!reduced && now >= memeAt) {
        memeIdx = (memeIdx + 1) % MEMES.length;
        say(MEMES[memeIdx], 3200);
        memeAt = now + 7000 + Math.random() * 7000;
      }
      if (bubbleUntil && now >= bubbleUntil) {
        bubbleUntil = 0;
        setBubble(null);
      }

      // ── brain: zoomies ──
      if (!reduced && now >= zoomAt) {
        zoomX = 60 + Math.random() * Math.max(120, window.innerWidth - 160);
        zoomY = 60 + Math.random() * Math.max(120, window.innerHeight - 160);
        zoomUntil = now + 1500;
        zoomAt = now + 22000 + Math.random() * 20000;
      }

      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mousedown", onDown, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mousedown", onDown);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, [enabled, supported]);

  if (!enabled || !supported) return null;
  return (
    <div
      ref={outerRef}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[60] opacity-0 transition-opacity duration-300"
      style={{ willChange: "transform" }}
    >
      {/* meme speech bubble (not flipped with the pet) */}
      <div
        className={`absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded-2xl rounded-bl-sm border border-white/15 bg-[#17141f]/95 px-3 py-1.5 text-[11px] font-semibold text-white shadow-xl transition-all duration-300 ${
          bubble ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
        }`}
      >
        {bubble || "·"}
      </div>
      {/* the fly snack */}
      <div
        ref={flyRef}
        className="absolute text-[15px] opacity-0 transition-opacity duration-200"
        style={{ left: 40, top: -30 }}
      >
        🪰
      </div>
      <div ref={innerRef} style={{ willChange: "transform" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/features/pet.jpg"
          alt=""
          width={56}
          height={56}
          className="h-14 w-14 rounded-full border-2 border-white/30 object-cover shadow-[0_10px_24px_-8px_rgba(0,0,0,0.7)]"
          draggable={false}
        />
      </div>
    </div>
  );
}
