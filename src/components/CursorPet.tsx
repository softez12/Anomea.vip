"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The frog pet trails behind the cursor with a slight lag, bobs while
 * "walking" and flips to face the movement direction. Pointer-events are
 * off so it never blocks clicks; only on fine-pointer devices.
 */
export default function CursorPet({ enabled }: { enabled: boolean }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [supported, setSupported] = useState(false);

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
    if (!outer || !inner) return;

    let tx = -200;
    let ty = -200;
    let x = -200;
    let y = -200;
    let dir = 1;
    let visible = false;
    let raf = 0;

    const onMove = (e: MouseEvent) => {
      tx = e.clientX;
      ty = e.clientY;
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

    const tick = (now: number) => {
      const dx = tx - x;
      x += dx * 0.13;
      y += (ty - y) * 0.13;
      if (Math.abs(dx) > 4) dir = dx > 0 ? 1 : -1;
      const bob = Math.sin(now / 260) * 3;
      outer.style.transform = `translate3d(${x + 16}px, ${y + 14}px, 0)`;
      inner.style.transform = `scaleX(${dir}) translateY(${bob}px)`;
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMove);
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
