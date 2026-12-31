"use client";

/**
 * Decorative scene layer for the three scene themes: winter (falling snow
 * that slowly piles up at the bottom), night (crescent moon, milky way,
 * twinkling stars) and Halloween (moon, fog, bats, pumpkins). The default
 * violet theme renders nothing. Pure CSS/SVG fixed layer behind the
 * cabinet content; particles are deterministic so server and client render
 * identical markup.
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

const GROUND_PUMPKINS: { left?: string; right?: string; size: number; delay: number }[] = [
  { left: "6%", size: 40, delay: 0 },
  { left: "13%", size: 27, delay: -0.8 },
  { right: "10%", size: 36, delay: -1.4 },
  { right: "4%", size: 24, delay: -0.4 },
];

const SPARKLES: [number, number][] = [
  [18, 14],
  [42, 8],
  [63, 20],
  [78, 12],
  [30, 26],
  [88, 24],
];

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

function makeParticles(count: number, glyphs: string[], seed: number, speed = 1): Particle[] {
  const rnd = mulberry(seed);
  return Array.from({ length: count }, () => {
    const glyph = glyphs[Math.floor(rnd() * glyphs.length)];
    return {
      left: rnd() * 104 - 2,
      duration: (7 + rnd() * 9) * speed,
      delay: -rnd() * 18 * speed,
      size: glyph === "•" ? 6 + rnd() * 8 : glyph === "❄" ? 8 + rnd() * 7 : 11 + rnd() * 16,
      sway: Math.round((rnd() - 0.5) * 100),
      opacity: glyph === "•" ? 0.35 + rnd() * 0.45 : 0.5 + rnd() * 0.5,
      glyph,
    };
  });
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
  const stars = useMemo(() => makeStars(56, 99), []);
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
  const snow = useMemo(() => makeParticles(44, ["•", "•", "•", "•", "❄"], 4242, 1.5), []);
  const pumpkins = useMemo(() => makeParticles(12, ["🎃"], 666, 1.35), []);

  if (!scene) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 overflow-hidden"
      style={{ zIndex: -1, animation: anim ? "sceneFade 0.55s ease-out both" : undefined }}
    >
      {scene === "winter" && (
        <>
          <div className="absolute -top-40 left-1/2 h-96 w-[60rem] max-w-none -translate-x-1/2 rounded-full bg-sky-400/10 blur-3xl" />
          <Falling particles={snow} anim={anim} dotClass="bg-white shadow-[0_0_6px_rgba(255,255,255,0.8)]" />
          {/* Snow slowly piles up at the bottom (two drift layers grow/shrink gently). */}
          <div
            className="absolute inset-x-0 bottom-0 h-[13vh] origin-bottom"
            style={anim ? { animation: "sceneSnowGrow 44s ease-in-out infinite alternate" } : undefined}
          >
            <Hills fill="rgba(219,234,254,0.08)" className="h-full" />
          </div>
          <div
            className="absolute inset-x-0 bottom-0 h-[9vh] origin-bottom"
            style={anim ? { animation: "sceneSnowGrow 34s ease-in-out infinite alternate" } : undefined}
          >
            <Hills fill="rgba(219,234,254,0.13)" second="rgba(219,234,254,0.06)" className="h-full" />
          </div>
          <div
            className="absolute inset-x-0 bottom-0 h-[5.5vh] origin-bottom"
            style={anim ? { animation: "sceneSnowGrow 27s ease-in-out infinite alternate" } : undefined}
          >
            <Hills fill="rgba(230,242,255,0.18)" second="rgba(255,255,255,0.07)" className="h-full" />
          </div>
        </>
      )}

      {scene === "night" && (
        <>
          <div
            className="absolute -top-[16%] left-[-25%] h-72 w-[150%] rotate-[-16deg] opacity-25 blur-2xl"
            style={{
              background:
                "linear-gradient(90deg, transparent, rgba(226,232,255,0.5) 30%, rgba(199,210,254,0.35) 55%, transparent 80%)",
            }}
          />
          <Moon className="left-[7%] top-[6%] h-20 w-20" />
          <Stars anim={anim} />
          {SPARKLES.map(([l, t], i) => (
            <span
              key={i}
              aria-hidden
              className="absolute text-white/80"
              style={{
                left: `${l}%`,
                top: `${t}%`,
                fontSize: 15,
                lineHeight: 1,
                animation: anim ? `sceneTwinkle ${2.4 + i * 0.5}s ease-in-out infinite` : undefined,
                animationDelay: `${-i * 0.7}s`,
              }}
            >
              ✦
            </span>
          ))}
          <Hills fill="#070912" second="#04050a" className="h-40" />
        </>
      )}

      {scene === "halloween" && (
        <>
          <div className="absolute -top-24 right-[6%] h-96 w-96 rounded-full bg-orange-600/15 blur-3xl" />
          <div className="absolute -top-24 left-[18%] h-80 w-80 rounded-full bg-purple-700/15 blur-3xl" />
          <Web />
          <Stars anim={anim} />
          <FogBand className="top-[52%]" anim={anim} duration={135} delay={-30} opacity={0.13} />
          <FogBand className="top-[64%]" anim={anim} duration={105} delay={-65} opacity={0.18} />
          <FogBand className="top-[76%]" anim={anim} duration={85} delay={-45} opacity={0.24} />
          <Bat className="top-[12%]" anim={anim} duration={34} delay={-8} />
          <Bat className="top-[20%]" anim={anim} duration={44} delay={-26} />
          <Bat className="top-[9%]" anim={anim} duration={52} delay={-41} />
          <Bat className="top-[16%]" anim={anim} duration={40} delay={-18} />
          <Falling particles={pumpkins} anim={anim} />
          <Hills fill="#0d0714" second="#07040c" className="h-40" />
          {GROUND_PUMPKINS.map((pk, i) => (
            <span
              key={i}
              aria-hidden
              className="absolute bottom-5 leading-none"
              style={{
                left: pk.left,
                right: pk.right,
                fontSize: pk.size,
                filter: "drop-shadow(0 0 14px rgba(249,115,22,0.85))",
                animation: anim ? "sceneBob 3.4s ease-in-out infinite" : undefined,
                animationDelay: `${pk.delay}s`,
              }}
            >
              🎃
            </span>
          ))}
        </>
      )}
    </div>
  );
}
