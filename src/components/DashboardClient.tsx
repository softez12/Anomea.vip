"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Props {
  username: string;
}

export default function DashboardClient({ username }: Props) {
  const router = useRouter();
  const [downloading, setDownloading] = useState(false);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const handleDownload = () => {
    setDownloading(true);
    // Simulate a download — in real usage point to actual file
    const link = document.createElement("a");
    link.href = "/api/download";
    link.download = "anomea.zip";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => setDownloading(false), 2000);
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#080808]">
      {/* Background */}
      <div
        className="absolute inset-0 z-0"
        style={{
          backgroundImage: "url('/images/hero-bg.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div className="absolute inset-0 z-0 bg-black/60" />

      {/* Top nav */}
      <nav className="relative z-10 flex items-center justify-between px-10 py-8">
        <div
          className="text-white font-light text-xl border border-white/40 w-9 h-9 flex items-center justify-center"
          style={{ letterSpacing: "0.05em" }}
        >
          N
        </div>
        <div className="flex items-center gap-6">
          <span className="text-white/50 text-xs font-light tracking-[0.2em] uppercase">
            {username}
          </span>
          <button
            onClick={handleLogout}
            className="text-white/40 hover:text-white text-xs font-light tracking-[0.2em] uppercase transition-colors"
          >
            Sign Out
          </button>
        </div>
      </nav>

      {/* Main */}
      <div className="relative z-10 flex min-h-[calc(100vh-160px)] items-center justify-center px-6">
        <div className="glass-card rounded-2xl w-full max-w-lg p-10 text-center">
          {/* Avatar */}
          <div className="w-20 h-20 rounded-full border border-white/20 flex items-center justify-center mx-auto mb-6 bg-white/5">
            <span className="text-white/80 text-3xl font-extralight">
              {username.charAt(0).toUpperCase()}
            </span>
          </div>

          <h2
            className="text-white font-extralight text-2xl mb-1"
            style={{ letterSpacing: "0.3em" }}
          >
            WELCOME
          </h2>
          <p
            className="text-white/60 font-light text-sm mb-1"
            style={{ letterSpacing: "0.15em" }}
          >
            {username}
          </p>
          <p
            className="text-white/30 text-xs mb-10"
            style={{ letterSpacing: "0.1em" }}
          >
            Member of the circle
          </p>

          {/* Download button */}
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="w-full bg-white text-black font-light text-xs tracking-[0.3em] uppercase py-4 rounded-xl hover:bg-white/90 active:scale-[0.98] transition-all mb-4 disabled:opacity-60 flex items-center justify-center gap-3"
          >
            {downloading ? (
              <>
                <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Downloading...
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                  <polyline points="7,10 12,15 17,10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Download
              </>
            )}
          </button>

          <p className="text-white/20 text-[10px] tracking-[0.15em] uppercase">
            Exclusive member access
          </p>
        </div>
      </div>

      {/* Bottom */}
      <div className="relative z-10 flex items-center justify-between px-10 pb-8">
        <div className="flex items-center gap-8">
          <span className="text-white/20 text-[10px] tracking-[0.2em] uppercase font-light">People</span>
          <span className="w-8 h-px bg-white/10" />
          <span className="text-white/20 text-[10px] tracking-[0.2em] uppercase font-light">Ideas</span>
          <span className="w-8 h-px bg-white/10" />
          <span className="text-white/20 text-[10px] tracking-[0.2em] uppercase font-light">Opportunities</span>
        </div>
        <span className="text-white/20 text-[10px] tracking-[0.2em] uppercase font-light">By Invitation Only</span>
      </div>
    </div>
  );
}
