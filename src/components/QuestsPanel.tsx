"use client";

import { useState, useEffect, useCallback } from "react";
import BadgeIcon from "./BadgeIcon";

interface Quest {
  id: string;
  emoji: string;
  title: string;
  description: string;
  color: string;
  earned: boolean;
  grantedAt: string | null;
  progress: string;
}

interface Stats {
  onlineHours: number;
  postsTotal: number;
  cfgPosts: number;
  badgesEarned: number;
  badgesTotal: number;
  accountDays: number;
  streakDays?: number;
  downloadsCount?: number;
}

/** Forum "Задания и ачивки" tab: catalogue, progress and earned state. */
export default function QuestsPanel() {
  const [quests, setQuests] = useState<Quest[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await fetch("/api/achievements");
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Не удалось загрузить задания");
        return;
      }
      setQuests(json.badges || []);
      setStats(json.stats || null);
    } catch {
      setError("Нет соединения");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  if (loading) return <p className="py-16 text-center text-xs text-[#958ea5]">Загрузка…</p>;
  if (error) {
    return (
      <div className="card-quiet p-8 text-center">
        <p className="text-sm text-[#e9a4af]">{error}</p>
        <button onClick={load} className="btn btn-ghost mt-4 rounded-full px-5 py-2.5 text-xs">
          Попробовать ещё раз
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="forum-rise flex flex-wrap items-center gap-2.5">
        <span className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs text-[#d1c9e0]">
          Значков: <strong className="text-white">{stats?.badgesEarned ?? quests.filter((q) => q.earned).length}</strong> / {stats?.badgesTotal ?? quests.length}
        </span>
        <span className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs text-[#d1c9e0]">
          На сайте: <strong className="text-white">{stats?.onlineHours ?? 0} ч</strong>
        </span>
        <span className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs text-[#d1c9e0]">
          В круге: <strong className="text-white">{stats?.accountDays ?? 0} дн.</strong>
        </span>
        <span className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs text-[#d1c9e0]">
          Серия дней: <strong className="text-white">{stats?.streakDays ?? 0} 🔥</strong>
        </span>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2">
        {quests.map((q, i) => (
          <li
            key={q.id}
            className={`forum-rise flex items-start gap-4 rounded-[18px] border p-5 ${
              q.earned ? "bg-white/[0.035]" : "bg-white/[0.015]"
            }`}
            style={{
              ["--d" as string]: `${Math.min(i, 10) * 50}ms`,
              borderColor: q.earned ? `color-mix(in srgb, ${q.color} 45%, transparent)` : "rgba(255,255,255,0.07)",
            }}
          >
            <BadgeIcon badge={q} earned={q.earned} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className={`text-[15px] font-semibold tracking-[-0.01em] ${q.earned ? "text-[#f5f2fb]" : "text-[#b9b1c9]"}`}>
                  {q.title}
                </h3>
                {q.earned && (
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-[0.06em]"
                    style={{ background: `color-mix(in srgb, ${q.color} 22%, transparent)`, color: q.color }}
                  >
                    получен
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-[#958ea5]">{q.description}</p>
              <p className="mt-2 text-[11px] text-[#837b96]">
                {q.earned
                  ? `Получен ${q.grantedAt ? new Date(q.grantedAt).toLocaleDateString("ru-RU") : ""}`
                  : q.progress
                    ? `Прогресс: ${q.progress}`
                    : "Не получен"}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <p className="text-xs leading-relaxed text-[#837b96]">
        Значки выдаются автоматически за задания выше — а ещё владелец круга может вручить особый значок вручную в админ-панели.
      </p>
    </div>
  );
}
