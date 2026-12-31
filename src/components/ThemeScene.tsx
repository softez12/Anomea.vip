"use client";

/**
 * Decorative scene layer for seasonal themes: summer sun & palms, winter
 * snow & pines, autumn falling leaves, spring blossom, beach waves and a
 * starry night. Pure CSS/SVG, fixed behind the cabinet content, particles
 * are deterministic so server and client render identical markup.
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
        className="absolute -inset-[80%] rounded-full blur-2xl"
        style={{
          background:
            "radial-gradient(circle, rgba(251,191,36,0.5) 0%, rgba(245,158,11,0.16) 45%, transparent 70%)",
          animation: anim ? "sceneSunPulse 6s ease-in-out infinite" : undefined,
        }}
      />
      <div
        className="relative h-full w-full rounded-full"
        style={{
          background: "radial-gradient(circle at 35% 35%, #fffbe8 0%, #fde68a 45%, #f59e0b 100%)",
          boxShadow: "0 0 60px 18px rgba(251,191,36,0.45)",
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
      <div className="relative h-12 w-52 rounded-full bg-white/10 blur-md" style={{ transform: `scale(${scale})`, transformOrigin: "left center" }}>
        <div className="absolute -top-6 left-8 h-16 w-24 rounded-full bg-white/10" />
        <div className="absolute -top-4 left-24 h-12 w-28 rounded-full bg-white/[0.08]" />
      </div>
    </div>
  );
}

function Palm({ className = "", flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 220 240"
      fill="none"
      className={`absolute ${className}`}
      style={flip ? { transform: "scaleX(-1)" } : undefined}
    >
      <path d="M96 240 C102 180 110 118 126 72 L140 78 C126 124 118 184 114 240 Z" fill="#03130d" opacity="0.85" />
      <g stroke="#03130d" strokeWidth="9" strokeLinecap="round" opacity="0.85">
        <path d="M133 74 C114 42 86 26 52 30" />
        <path d="M133 74 C124 44 102 24 72 12" />
        <path d="M133 74 C146 40 172 22 204 24" />
        <path d="M133 74 C158 48 186 42 210 54" />
        <path d="M133 74 C108 56 80 54 56 68" />
      </g>
      <circle cx="126" cy="82" r="7" fill="#03130d" opacity="0.85" />
      <circle cx="141" cy="84" r="6" fill="#03130d" opacity="0.85" />
    </svg>
  );
}

function Pine({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 160 240" className={`absolute ${className}`}>
      <path
        d="M80 6 L105 56 L92 56 L119 102 L103 102 L133 152 L101 152 L101 180 L126 210 L34 210 L59 180 L59 152 L27 152 L57 102 L41 102 L68 56 L55 56 Z"
        fill="#081b16"
        opacity="0.9"
      />
      <rect x="71" y="208" width="18" height="30" fill="#081b16" opacity="0.9" />
    </svg>
  );
}

function RoundTree({
  className = "",
  palette,
  trunk = "#241407",
}: {
  className?: string;
  palette: string[];
  trunk?: string;
}) {
  return (
    <svg aria-hidden viewBox="0 0 200 240" className={`absolute ${className}`}>
      <path d="M90 240 C95 204 97 182 99 158 L109 158 C111 182 113 204 118 240 Z" fill={trunk} opacity="0.9" />
      <path
        d="M102 162 C84 146 66 140 50 142 M104 160 C120 144 138 138 152 140"
        stroke={trunk}
        strokeWidth="7"
        strokeLinecap="round"
        fill="none"
        opacity="0.9"
      />
      <circle cx="100" cy="104" r="56" fill={palette[0]} opacity="0.92" />
      <circle cx="52" cy="126" r="32" fill={palette[1]} opacity="0.92" />
      <circle cx="148" cy="126" r="32" fill={palette[1]} opacity="0.92" />
      <circle cx="70" cy="72" r="34" fill={palette[2]} opacity="0.92" />
      <circle cx="130" cy="72" r="34" fill={palette[2]} opacity="0.92" />
      <circle cx="100" cy="130" r="30" fill={palette[3]} opacity="0.9" />
    </svg>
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

  if (!scene) return null;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden" style={{ zIndex: -1 }}>
      {scene === "summer" && (
        <>
          <Sun className="right-[6%] top-[5%] h-28 w-28" anim={anim} />
          <Cloud className="top-[10%]" anim={anim} duration={75} delay={-20} />
          <Cloud className="top-[22%]" anim={anim} duration={95} delay={-55} scale={0.7} />
          <Cloud className="top-[6%]" anim={anim} duration={60} delay={-40} scale={0.5} />
          <Palm className="bottom-0 left-[-1rem] h-[46vh]" />
          <Palm className="bottom-0 right-[-1rem] h-[38vh]" flip />
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-amber-500/10 to-transparent" />
        </>
      )}

      {scene === "winter" && (
        <>
          <div className="absolute -top-40 left-1/2 h-96 w-[60rem] max-w-none -translate-x-1/2 rounded-full bg-sky-400/10 blur-3xl" />
          <Moon className="right-[9%] top-[7%] h-16 w-16" />
          <Falling particles={snow} anim={anim} dotClass="bg-white shadow-[0_0_6px_rgba(255,255,255,0.8)]" />
          <Hills fill="rgba(219,234,254,0.14)" second="rgba(219,234,254,0.07)" className="h-36" />
          <Pine className="bottom-4 left-[2%] h-[34vh]" />
          <Pine className="bottom-1 right-[5%] h-[26vh]" />
        </>
      )}

      {scene === "autumn" && (
        <>
          <div className="absolute -top-32 right-[10%] h-80 w-80 rounded-full bg-orange-500/10 blur-3xl" />
          <Falling particles={leaves} anim={anim} />
          <RoundTree className="bottom-0 left-[1%] h-[40vh]" palette={["#9a3412", "#c2410c", "#dc2626", "#f59e0b"]} />
          <RoundTree className="bottom-0 right-[3%] h-[32vh]" palette={["#7c2d12", "#b45309", "#ea580c", "#facc15"]} />
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-orange-600/15 to-transparent" />
        </>
      )}

      {scene === "spring" && (
        <>
          <div className="absolute -top-32 left-[8%] h-80 w-80 rounded-full bg-pink-400/10 blur-3xl" />
          <Falling particles={petals} anim={anim} dotClass="bg-pink-200" />
          <Hills fill="rgba(34,197,94,0.10)" second="rgba(74,222,128,0.07)" className="h-32" />
          <RoundTree className="bottom-0 left-[2%] h-[42vh]" palette={["#f9a8d4", "#fbcfe8", "#f472b6", "#fff1f2"]} trunk="#3f2a1d" />
          <RoundTree className="bottom-0 right-[4%] h-[30vh]" palette={["#4ade80", "#86efac", "#22c55e", "#bbf7d0"]} trunk="#2b1d12" />
        </>
      )}

      {scene === "beach" && (
        <>
          <Sun className="left-[5%] top-[5%] h-24 w-24" anim={anim} />
          <Cloud className="top-[13%]" anim={anim} duration={80} delay={-30} />
          <Cloud className="top-[23%]" anim={anim} duration={105} delay={-70} scale={0.7} />
          <Gull className="top-[17%]" anim={anim} duration={48} delay={-12} />
          <Gull className="top-[25%]" anim={anim} duration={62} delay={-38} />
          <div className="absolute inset-x-0 bottom-0 h-9 bg-gradient-to-t from-amber-200/15 to-transparent" />
          <Sea anim={anim} />
          <Palm className="bottom-10 left-[1%] h-[40vh]" />
          <Palm className="bottom-8 right-[0%] h-[34vh]" flip />
        </>
      )}

      {scene === "night" && (
        <>
          <Moon className="left-[7%] top-[6%] h-20 w-20" />
          <Stars anim={anim} />
          <Pine className="bottom-10 left-[3%] h-[30vh]" />
          <Pine className="bottom-6 right-[6%] h-[22vh]" />
          <Hills fill="#070912" second="#04050a" className="h-40" />
        </>
      )}
    </div>
  );
}
