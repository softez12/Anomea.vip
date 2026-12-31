"use client";

/**
 * Decorative scene layer for seasonal themes: summer sun & clouds, winter
 * snow, autumn falling leaves, spring blossom petals, beach waves, starry
 * night and a foggy Halloween. Pure CSS/SVG fixed layer behind the cabinet
 * content; particles are deterministic so server and client render the
 * same markup. (Trees/palms were removed — they looked crude.)
 */
import { useMemo, type CSSProperties } from "react";

interface Particle {
  left: number;
  duration: number;
  delay: number;
  size: number;
  sway: number;
  opacity: number;
  glyph: string;
}

function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeParticles(count: number, glyphs: string[], seed: number): Particle[] {
  const rnd = mulberry(seed);
  return Array.from({ length: count }, () => ({
    left: rnd() * 104 - 2,
    duration: 7 + rnd() * 9,
    delay: -rnd() * 18,
    size: 11 + rnd() * 16,
    sway: Math.round((rnd() - 0.5) * 100),
    opacity: 0.5 + rnd() * 0.5,
    glyph: glyphs[Math.floor(rnd() * glyphs.length)],
  }));
}

function makeStars(count: number, seed: number) {
  const rnd = mulberry(seed);
  return Array.from({ length: count }, () => ({
    left: rnd() * 100,
    top: rnd() * 68,
    size: 1 + rnd() * 2.4,
    duration: 2 + rnd() * 3,
    delay: -rnd() * 4,
    opacity: 0.4 + rnd() * 0.6,
  }));
}

function Sun({ className = "", anim }: { className?: string; anim: boolean }) {
  return (
    <div aria-hidden className={`absolute ${className}`}>
      <div
        className="absolute -inset-[130%] rounded-full blur-2xl"
        style={{
          background:
            "radial-gradient(circle, rgba(251,191,36,0.42) 0%, rgba(245,158,11,0.14) 45%, transparent 70%)",
          animation: anim ? "sceneSunPulse 6s ease-in-out infinite" : undefined,
        }}
      />
      <div
        className="relative h-full w-full rounded-full blur-[1px]"
        style={{
          background:
            "radial-gradient(circle, #fff6d8 0%, rgba(253,224,171,0.92) 38%, rgba(251,191,36,0.32) 64%, transparent 76%)",
        }}
      />
    </div>
  );
}

function Moon({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`absolute ${className}`}>
      <div
        className="h-full w-full rounded-full"
        style={{
          boxShadow: "18px 8px 0 0 #e8edf7",
          transform: "rotate(-24deg)",
          filter: "drop-shadow(0 0 18px rgba(199,210,254,0.55))",
        }}
      />
    </div>
  );
}

function Cloud({
  className = "",
  anim,
  duration = 75,
  delay = 0,
  scale = 1,
}: {
  className?: string;
  anim: boolean;
  duration?: number;
  delay?: number;
  scale?: number;
}) {
  return (
    <div
      aria-hidden
      className={`absolute left-0 ${className}`}
      style={anim ? { animation: `sceneDrift ${duration}s linear infinite`, animationDelay: `${delay}s` } : undefined}
    >
      <div
        className="relative h-12 w-52 rounded-full bg-white/10 blur-md"
        style={{ transform: `scale(${scale})`, transformOrigin: "left center" }}
      >
        <div className="absolute -top-6 left-8 h-16 w-24 rounded-full bg-white/10" />
        <div className="absolute -top-4 left-24 h-12 w-28 rounded-full bg-white/[0.08]" />
      </div>
    </div>
  );
}

function Hills({ fill, second, className = "" }: { fill: string; second?: string; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1440 190"
      preserveAspectRatio="none"
      className={`absolute inset-x-0 bottom-0 w-full ${className}`}
    >
      {second && (
        <path d="M0 132 C260 84 520 158 780 116 C1040 74 1240 140 1440 104 L1440 190 L0 190 Z" fill={second} opacity="0.7" />
      )}
      <path d="M0 150 C280 104 560 172 840 132 C1080 98 1280 152 1440 122 L1440 190 L0 190 Z" fill={fill} />
    </svg>
  );
}

function Sea({ anim }: { anim: boolean }) {
  const wave =
    "M0 72 Q120 24 240 72 T480 72 T720 72 T960 72 T1200 72 T1440 72 T1680 72 T1920 72 T2160 72 T2400 72 T2640 72 T2880 72 L2880 150 L0 150 Z";
  return (
    <div aria-hidden className="absolute inset-x-0 bottom-0 h-32 overflow-hidden">
      <svg
        viewBox="0 0 2880 150"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-full w-[200%]"
        style={anim ? { animation: "sceneWaveSlide 18s linear infinite" } : undefined}
      >
        <path d={wave} fill="rgba(8,145,178,0.30)" />
      </svg>
      <svg
        viewBox="0 0 2880 150"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-full w-[200%]"
        style={anim ? { animation: "sceneWaveSlide 27s linear infinite", animationDelay: "-11s" } : undefined}
      >
        <path d={wave} fill="rgba(14,116,144,0.45)" transform="translate(0 26)" />
      </svg>
    </div>
  );
}

function Gull({
  className = "",
  anim,
  duration = 55,
  delay = 0,
}: {
  className?: string;
  anim: boolean;
  duration?: number;
  delay?: number;
}) {
  return (
    <div
      aria-hidden
      className={`absolute left-0 ${className}`}
      style={anim ? { animation: `sceneDrift ${duration}s linear infinite`, animationDelay: `${delay}s` } : undefined}
    >
      <svg viewBox="0 0 36 14" className="h-4 w-9" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="2.4" strokeLinecap="round">
        <path d="M2 10 Q10 2 18 10 Q26 2 34 10" />
      </svg>
    </div>
  );
}

function Bat({ className = "", anim, duration = 38, delay = 0 }: { className?: string; anim: boolean; duration?: number; delay?: number }) {
  return (
    <div
      aria-hidden
      className={`absolute left-0 ${className}`}
      style={anim ? { animation: `sceneDrift ${duration}s linear infinite`, animationDelay: `${delay}s` } : undefined}
    >
      <span
        className="inline-block text-[22px] leading-none"
        style={anim ? { animation: "sceneBob 1.7s ease-in-out infinite" } : undefined}
      >
        🦇
      </span>
    </div>
  );
}

function FogBand({
  className = "",
  anim,
  duration = 120,
  delay = 0,
  opacity = 0.5,
}: {
  className?: string;
  anim: boolean;
  duration?: number;
  delay?: number;
  opacity?: number;
}) {
  return (
    <div
      aria-hidden
      className={`absolute left-0 h-28 w-[75vw] blur-3xl ${className}`}
      style={{
        background: `linear-gradient(90deg, transparent, rgba(203,213,225,${opacity}) 35%, rgba(203,213,225,${opacity}) 65%, transparent)`,
        ...(anim
          ? { animation: `sceneDrift ${duration}s linear infinite`, animationDelay: `${delay}s` }
          : { left: "8%" }),
      }}
    />
  );
}

function Web() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 200 200"
      className="absolute left-0 top-0 h-44 w-44 opacity-70"
      fill="none"
      stroke="rgba(255,255,255,0.22)"
      strokeWidth="1.4"
    >
      <path d="M0 0 L196 26 M0 0 L168 88 M0 0 L100 166 M0 0 L28 198" />
      <path d="M40 10 Q64 34 90 20 M74 38 Q102 62 134 42 M110 70 Q142 92 172 66" />
      <path d="M10 52 Q34 74 60 64 M24 98 Q54 120 86 106 M46 138 Q76 160 106 146" />
    </svg>
  );
}

function Falling({ particles, anim, dotClass }: { particles: Particle[]; anim: boolean; dotClass?: string }) {
  if (!anim) return null;
  return (
    <>
      {particles.map((p, i) => (
        <span
          key={i}
          aria-hidden
          className="absolute top-0 inline-block will-change-transform"
          style={
            {
              left: `${p.left}%`,
              fontSize: p.size,
              lineHeight: 1,
              opacity: p.opacity,
              animation: `sceneFall ${p.duration}s linear infinite`,
              animationDelay: `${p.delay}s`,
              "--sway": `${p.sway}px`,
            } as CSSProperties
          }
        >
          {p.glyph === "•" ? (
            <span
              className={`block rounded-full ${dotClass || "bg-white"}`}
              style={{ width: Math.max(3, p.size / 3), height: Math.max(3, p.size / 3) }}
            />
          ) : (
            p.glyph
          )}
        </span>
      ))}
    </>
  );
}

function Stars({ anim }: { anim: boolean }) {
  const stars = useMemo(() => makeStars(42, 99), []);
  return (
    <>
      {stars.map((s, i) => (
        <span
          key={i}
          aria-hidden
          className="absolute rounded-full bg-white"
          style={{
            left: `${s.left}%`,
            top: `${s.top}%`,
            width: s.size,
            height: s.size,
            opacity: s.opacity,
            animation: anim ? `sceneTwinkle ${s.duration}s ease-in-out infinite` : undefined,
            animationDelay: `${s.delay}s`,
          }}
        />
      ))}
    </>
  );
}

export default function ThemeScene({ scene, animationsOff = false }: { scene?: string; animationsOff?: boolean }) {
  const anim = !animationsOff;
  const snow = useMemo(() => makeParticles(30, ["❄", "•", "•"], 4242), []);
  const leaves = useMemo(() => makeParticles(22, ["🍂", "🍁", "🍃"], 777), []);
  const petals = useMemo(() => makeParticles(24, ["🌸", "•", "•"], 31337), []);
  const pumpkins = useMemo(() => makeParticles(9, ["🎃"], 666), []);

  if (!scene) return null;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden" style={{ zIndex: -1 }}>
      {scene === "summer" && (
        <>
          <Sun className="right-[7%] top-[6%] h-20 w-20" anim={anim} />
          <Cloud className="top-[10%]" anim={anim} duration={75} delay={-20} />
          <Cloud className="top-[22%]" anim={anim} duration={95} delay={-55} scale={0.7} />
          <Cloud className="top-[6%]" anim={anim} duration={60} delay={-40} scale={0.5} />
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-amber-500/10 to-transparent" />
        </>
      )}

      {scene === "winter" && (
        <>
          <div className="absolute -top-40 left-1/2 h-96 w-[60rem] max-w-none -translate-x-1/2 rounded-full bg-sky-400/10 blur-3xl" />
          <Moon className="right-[9%] top-[7%] h-16 w-16" />
          <Falling particles={snow} anim={anim} dotClass="bg-white shadow-[0_0_6px_rgba(255,255,255,0.8)]" />
          <Hills fill="rgba(219,234,254,0.14)" second="rgba(219,234,254,0.07)" className="h-36" />
        </>
      )}

      {scene === "autumn" && (
        <>
          <div className="absolute -top-32 right-[10%] h-80 w-80 rounded-full bg-orange-500/10 blur-3xl" />
          <Falling particles={leaves} anim={anim} />
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-orange-700/15 to-transparent" />
        </>
      )}

      {scene === "spring" && (
        <>
          <div className="absolute -top-32 left-[8%] h-80 w-80 rounded-full bg-pink-400/10 blur-3xl" />
          <Falling particles={petals} anim={anim} dotClass="bg-pink-200" />
          <Hills fill="rgba(34,197,94,0.10)" second="rgba(74,222,128,0.07)" className="h-32" />
        </>
      )}

      {scene === "beach" && (
        <>
          <Sun className="left-[5%] top-[5%] h-16 w-16" anim={anim} />
          <Cloud className="top-[13%]" anim={anim} duration={80} delay={-30} />
          <Cloud className="top-[23%]" anim={anim} duration={105} delay={-70} scale={0.7} />
          <Gull className="top-[17%]" anim={anim} duration={48} delay={-12} />
          <Gull className="top-[25%]" anim={anim} duration={62} delay={-38} />
          <div className="absolute inset-x-0 bottom-0 h-9 bg-gradient-to-t from-amber-200/15 to-transparent" />
          <Sea anim={anim} />
        </>
      )}

      {scene === "night" && (
        <>
          <Moon className="left-[7%] top-[6%] h-20 w-20" />
          <Stars anim={anim} />
          <Hills fill="#070912" second="#04050a" className="h-40" />
        </>
      )}

      {scene === "halloween" && (
        <>
          <div className="absolute -top-24 right-[6%] h-96 w-96 rounded-full bg-orange-600/15 blur-3xl" />
          <div className="absolute -top-24 left-[18%] h-80 w-80 rounded-full bg-purple-700/15 blur-3xl" />
          <Web />
          <Moon className="right-[9%] top-[6%] h-24 w-24" />
          <Stars anim={anim} />
          <FogBand className="top-[58%]" anim={anim} duration={130} delay={-40} opacity={0.16} />
          <FogBand className="top-[72%]" anim={anim} duration={95} delay={-70} opacity={0.22} />
          <Bat className="top-[12%]" anim={anim} duration={34} delay={-8} />
          <Bat className="top-[20%]" anim={anim} duration={44} delay={-26} />
          <Bat className="top-[9%]" anim={anim} duration={52} delay={-41} />
          <Falling particles={pumpkins} anim={anim} />
          <Hills fill="#0d0714" second="#07040c" className="h-40" />
        </>
      )}
    </div>
  );
}
