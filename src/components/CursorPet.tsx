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
];

/** TikTok-style memes the pet digs up on its screen-edge excursions. */
const TIKTOK_MEMES = [
  "POV: ты зашёл на аимку 💀😂",
  "когда тиммейт опять без армора 🤡",
  "один в поле воин? я в соло на миду 🫡",
  "когда конфиг залетел с первого раза 😎🔥",
  "тот самый момент: шаги… а это сосед 😅",
  "когда КФГ лучше, чем скилл 😂",
  "POV: снег за окном, а ты на сайте ❄️",
  "байт года: я и муха 🪰",
  "мышечная память? у лягушки — да 🐸",
  "топ мувмент: упал — встал — ква 😂",
];

const FLEE_PHRASES = ["Ква! 😾", "Эй! Не тыккай! 🐸", "Убегаю! 💨", "Руки прочь! 🙈"];
const YUM_PHRASES = ["ням! 😋", "вкусно! 🍰", "ещё! 😍", "ква-ням 🐸", "топ! 👌"];
const FOODS = ["🍰", "🍓", "🍩", "🪰", "🍬"];

/**
 * The frog pet lives behind the cursor:
 *  - trails with lag, bobbing, leaning and squashing with speed,
 *  - flees fast cursor approaches and nearby left clicks,
 *  - eats flies that appear on their own — and food you give it with a
 *    RIGHT click near the pet (eats, hops, says thanks),
 *  - when the cursor is idle it wanders off on its own,
 *  - every so often it dashes to the edge of the screen and holds up a
 *    TikTok-style meme sign before coming back.
 * One rAF loop drives everything on refs; only bubble text is React state.
 */
export default function CursorPet({ enabled, size = 56, skinFilter }: { enabled: boolean; size?: number; skinFilter?: string }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const flyRef = useRef<HTMLDivElement>(null);
  const foodRef = useRef<HTMLDivElement>(null);
  const [supported, setSupported] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const [bubbleAlign, setBubbleAlign] = useState<"center" | "left" | "right">("center");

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
    const food = foodRef.current;
    if (!outer || !inner) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let tx = -200, ty = -200;
    let x = -200, y = -200;
    let vx = 0, vy = 0;
    let dir = 1;
    let visible = false;
    let raf = 0;
    let lastT = performance.now();
    let lastMouseT = performance.now();
    let prevTx = -200, prevTy = -200;

    const now0 = performance.now();
    let fleeUntil = 0, fleeX = 0, fleeY = 0;
    let zoomUntil = 0, zoomX = 0, zoomY = 0;
    let zoomAt = now0 + 16000 + Math.random() * 10000;
    let flyUntil = 0;
    let eatAt = now0 + 6000 + Math.random() * 7000;
    let hopStart = 0;
    let foodUntil = 0, foodDX = 0, foodDY = 0;
    let wanderUntil = 0, wanderX = 0, wanderY = 0, wanderAt = 0;
    let excursionUntil = 0, excursionX = 0, excursionY = 0;
    let excursionAt = now0 + 4000 + Math.random() * 3000;
    let excursionBubbleAt = 0;
    let pendingMeme = "";
    let welcomeAt = 0;
    let memeAt = now0 + 6000;
    let bubbleUntil = 0;
    let memeIdx = 0, tiktokIdx = 0;

    const say = (text: string, ms: number, align: "center" | "left" | "right" = "center") => {
      setBubble(text);
      setBubbleAlign(align);
      bubbleUntil = performance.now() + ms;
    };
    const hide = (el: HTMLDivElement | null) => { if (el) el.style.opacity = "0"; };

    const fleeFrom = (px: number, py: number, now: number) => {
      const ang = Math.random() * Math.PI * 2;
      const dist = 170 + Math.random() * 150;
      fleeX = Math.min(window.innerWidth - 80, Math.max(40, px + Math.cos(ang) * dist));
      fleeY = Math.min(window.innerHeight - 80, Math.max(40, py + Math.sin(ang) * dist));
      fleeUntil = now + 1300;
      say(FLEE_PHRASES[Math.floor(Math.random() * FLEE_PHRASES.length)], 1400);
    };

    const excursion = (now: number) => {
      const leftEdge = Math.random() < 0.5;
      excursionX = leftEdge ? 72 : Math.max(72, window.innerWidth - 160);
      excursionY = 110 + Math.random() * Math.max(80, window.innerHeight - 260);
      excursionUntil = now + 4300;
      pendingMeme = TIKTOK_MEMES[tiktokIdx % TIKTOK_MEMES.length];
      tiktokIdx++;
      // The sign goes up once the pet has actually arrived at the edge.
      excursionBubbleAt = now + 800;
    };

    const feedAt = (cx: number, cy: number, now: number) => {
      if (!food) return;
      foodDX = cx - x;
      foodDY = cy - y;
      food.textContent = FOODS[Math.floor(Math.random() * FOODS.length)];
      food.style.left = `${foodDX}px`;
      food.style.top = `${foodDY}px`;
      food.style.opacity = "1";
      foodUntil = now + 1700;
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
        welcomeAt = performance.now() + 700;
      }
    };
    const onLeave = () => {
      visible = false;
      outer.style.opacity = "0";
    };
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const d = Math.hypot(e.clientX - x, e.clientY - y);
      if (d < 110) fleeFrom(e.clientX, e.clientY, performance.now());
    };
    const onContextMenu = (e: MouseEvent) => {
      // Right-click near the pet = feed it instead of the browser menu.
      const d = Math.hypot(e.clientX - x, e.clientY - y);
      if (d < 150) {
        e.preventDefault();
        feedAt(e.clientX, e.clientY, performance.now());
      }
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      try {
      const dt = Math.min(50, now - lastT);
      lastT = now;
      const mouseSpeed = dt > 0 ? (Math.hypot(tx - prevTx, ty - prevTy) / dt) * 1000 : 0;
      prevTx = tx;
      prevTy = ty;

      const distToCursor = Math.hypot(tx - x, ty - y);
      if (!reduced && now >= fleeUntil && distToCursor < 64 && mouseSpeed > 700) {
        fleeFrom(tx, ty, now);
      }
      if (now >= excursionAt && now >= excursionUntil && now >= fleeUntil && now >= foodUntil) {
        excursion(now);
        excursionAt = now + 6000 + Math.random() * 6000;
      }
      if (excursionBubbleAt && now >= excursionBubbleAt) {
        excursionBubbleAt = 0;
        say(`🎬 ${pendingMeme}`, 4500, excursionX < window.innerWidth / 2 ? "left" : "right");
      }
      if (welcomeAt && now >= welcomeAt) {
        welcomeAt = 0;
        const m = TIKTOK_MEMES[tiktokIdx % TIKTOK_MEMES.length];
        tiktokIdx++;
        say(`🎬 ${m}`, 4500);
      }
      if (!reduced && now >= zoomAt && now >= excursionUntil && now >= foodUntil) {
        zoomX = 60 + Math.random() * Math.max(120, window.innerWidth - 160);
        zoomY = 60 + Math.random() * Math.max(120, window.innerHeight - 160);
        zoomUntil = now + 1500;
        zoomAt = now + 20000 + Math.random() * 18000;
      }
      // Idle wander: cursor rests ~4s — pet goes for a walk nearby.
      if (!reduced && now - lastMouseT > 4000 && now >= wanderAt && now >= excursionUntil && now >= foodUntil) {
        wanderX = Math.min(window.innerWidth - 80, Math.max(30, x + (Math.random() - 0.5) * 320));
        wanderY = Math.min(window.innerHeight - 80, Math.max(30, y + (Math.random() - 0.5) * 220));
        wanderUntil = now + 3000;
        wanderAt = now + 3000 + Math.random() * 2500;
      }

      // Target priority: excursion edge > handed food > flee > fly > zoomies > wander > cursor
      let gx = tx + 16;
      let gy = ty + 14;
      let follow = 0.13;
      if (now < excursionUntil) {
        gx = excursionX; gy = excursionY; follow = 0.2;
      } else if (now < foodUntil) {
        gx = x + foodDX; gy = y + foodDY; follow = 0.24;
      } else if (now < fleeUntil) {
        gx = fleeX; gy = fleeY; follow = 0.22;
      } else if (!reduced && fly && now < flyUntil) {
        gx = x + (fly.offsetLeft || 40); gy = y + (fly.offsetTop || -30); follow = 0.2;
      } else if (!reduced && now < zoomUntil) {
        gx = zoomX; gy = zoomY; follow = 0.16;
      } else if (!reduced && now < wanderUntil) {
        gx = wanderX; gy = wanderY; follow = 0.08;
      }

      const px = x, py = y;
      x += (gx - x) * follow;
      y += (gy - y) * follow;
      vx = dt > 0 ? ((x - px) / dt) * 1000 : 0;
      vy = dt > 0 ? ((y - py) / dt) * 1000 : 0;
      if (Math.abs(vx) > 30) dir = vx > 0 ? 1 : -1;

      let hop = 0;
      let spin = 0;
      if (hopStart) {
        const t = (now - hopStart) / 520;
        if (t >= 1) hopStart = 0;
        else {
          hop = -Math.sin(t * Math.PI) * 16;
          spin = -360 * t * dir; // happy backflip while eating
        }
      }
      const speed = Math.hypot(vx, vy);
      const bob = reduced ? 0 : Math.sin(now / 260) * Math.min(4, 1 + speed / 220);
      const squash = reduced ? 1 : Math.max(0.82, 1 - Math.min(0.18, speed / 6000));
      const tilt = reduced ? 0 : Math.max(-10, Math.min(10, vx / 90));

      outer.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      const breathe = speed < 30 ? 1 + Math.sin(now / 900) * 0.025 : 1;
      inner.style.transform = `scaleX(${dir}) rotate(${tilt * dir + spin}deg) scale(${breathe}, ${squash}) translateY(${bob + hop}px)`;

      // Fly snack lifecycle
      if (!reduced && now >= eatAt && !flyUntil && now >= excursionUntil) {
        if (fly) {
          fly.style.left = `${30 + Math.random() * 50}px`;
          fly.style.top = `${-34 - Math.random() * 16}px`;
          fly.style.opacity = "1";
        }
        flyUntil = now + 1500;
        eatAt = now + 14000 + Math.random() * 16000;
      }
      if (flyUntil && now >= flyUntil) {
        flyUntil = 0;
        hide(fly);
        hopStart = now;
        say("ням! 🪰😋", 1500);
      }

      // Hand-fed food lifecycle (right click)
      if (foodUntil && now >= foodUntil) {
        foodUntil = 0;
        hide(food);
        hopStart = now;
        say(YUM_PHRASES[Math.floor(Math.random() * YUM_PHRASES.length)], 1600);
      }

      // Meme chatter bubbles — content, not motion: shown even with
      // reduced-motion, because enabling the pet is an explicit opt-in.
      if (now >= memeAt && now >= excursionUntil && now >= fleeUntil && !welcomeAt) {
        if (Math.random() < 0.5) {
          const m = TIKTOK_MEMES[tiktokIdx % TIKTOK_MEMES.length];
          tiktokIdx++;
          say(`🎬 ${m}`, 4500);
        } else {
          memeIdx = (memeIdx + 1) % MEMES.length;
          say(MEMES[memeIdx], 3000);
        }
        memeAt = now + 6000 + Math.random() * 5000;
      }
      if (bubbleUntil && now >= bubbleUntil) {
        bubbleUntil = 0;
        setBubble(null);
      }
      } catch {
        /* a stray error must never freeze the pet */
      }
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mousedown", onDown, { passive: true });
    window.addEventListener("contextmenu", onContextMenu);
    document.documentElement.addEventListener("mouseleave", onLeave);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("contextmenu", onContextMenu);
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
      <div
        style={{ borderColor: "color-mix(in srgb, var(--acc1) 50%, transparent)" }}
        className={`absolute bottom-full mb-2 max-w-[340px] rounded-2xl border-2 bg-[#17141f]/97 px-5 py-3 text-center text-[15px] font-bold leading-snug text-white shadow-[0_14px_44px_-10px_var(--acc1)] backdrop-blur-sm transition-all duration-300 ${
          bubbleAlign === "left" ? "left-0 rounded-bl-sm" : bubbleAlign === "right" ? "right-0 rounded-br-sm" : "left-1/2 -translate-x-1/2 rounded-bl-sm"
        } ${
          bubble ? "translate-y-0 scale-100 opacity-100" : "translate-y-1 scale-75 opacity-0"
        }`}
      >
        {bubble || "·"}
      </div>
      <div ref={flyRef} className="absolute text-[15px] opacity-0 transition-opacity duration-200" style={{ left: 40, top: -30 }}>
        🪰
      </div>
      <div ref={foodRef} className="absolute text-[19px] opacity-0 transition-opacity duration-200" style={{ left: 40, top: 20 }}>
        🍰
      </div>
      <div aria-hidden className="absolute left-1/2 top-full -mt-0.5 h-2 -translate-x-1/2 rounded-full bg-black/40 blur-[3px]" style={{ width: Math.max(24, size * 0.62) }} />
      <div ref={innerRef} style={{ willChange: "transform" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/features/pet.jpg"
          alt=""
          width={size}
          height={size}
          style={{ width: size, height: size, filter: skinFilter }}
          className="rounded-full border-2 border-white/30 object-cover shadow-[0_10px_24px_-8px_rgba(0,0,0,0.7)]"
          draggable={false}
        />
      </div>
    </div>
  );
}
