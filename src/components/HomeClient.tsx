"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Crosshair, Globe, House, LockKeyhole, LogIn, Search, Settings, Star } from "lucide-react";
import RegisterForm from "./RegisterForm";
import LoginForm from "./LoginForm";
import "./home.css";

function Mark() {
  return (
    <svg className="anomea-mark" viewBox="0 0 36 32" aria-hidden="true">
      <path fill="currentColor" fillRule="evenodd" d="M18 1 36 31H25l-3-5H10l-3 5H0L18 1Zm-1 13-4 7h8Z" />
    </svg>
  );
}

const columns = [
  [
    { title: "player esp", rows: ["player esp"] },
    { title: "removals", rows: ["damage indicator", "decals", "flash", "fog", "hud gradient", "legs", "recoil", "remove scope", "scoped hands", "shadows", "skybox 2d", "skybox 3d", "skybox fog", "smoke"] },
  ],
  [
    { title: "colored models", rows: ["enemy behind walls", "enemy history", "enemy on shot", "enemy ragdolls", "local arms", "local colorize stattrak", "local gloves", "local player", "local skeleton", "local stattrak knife", "local stattrak weapon", "local weapon", "team behind walls", "team player"] },
    { title: "screen effects", rows: ["chromatic aberration"] },
  ],
];

function MenuPreview() {
  return (
    <div className="preview" aria-hidden="true">
      <div className="preview-window">
        <div className="preview-bar">
          <strong><Mark />anomea</strong>
          <div><Crosshair /><Globe /><Star /><Settings /><House /></div>
          <span><Search />search</span>
        </div>
        <div className="preview-columns">
          {columns.map((column) => (
            <div key={column[0].title}>
              {column.map(({ title, rows }) => (
                <div key={title}>
                  <small>{title}</small>
                  {rows.map((row) => (
                    <div className="preview-row" key={row}>
                      {row}{rows.length === 1 && <span>•••</span>}<i />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function HomeClient() {
  const [view, setView] = useState<"join" | "login">("join");
  const router = useRouter();
  const handleSuccess = (isAdmin: boolean) => router.push(isAdmin ? "/admin" : "/dashboard");

  return (
    <div className="landing">
      <header>
        <strong><Mark />anomea</strong>
        <button className="btn" onClick={() => setView(view === "join" ? "login" : "join")}>
          <LogIn size={16} />{view === "join" ? "Войти" : "Регистрация"}
        </button>
      </header>
      <main>
        <MenuPreview />
        <section className="fade-up">
          <div className="access-label"><LockKeyhole size={14} />Только по приглашению</div>
          <h1>Anomea<span>.vip</span></h1>
          {view === "join" ? (
            <RegisterForm onSuccess={() => handleSuccess(false)} onSwitchToLogin={() => setView("login")} />
          ) : (
            <LoginForm onSuccess={handleSuccess} onSwitchToRegister={() => setView("join")} />
          )}
        </section>
      </main>
      <footer>© Anomea.vip</footer>
    </div>
  );
}
