"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatPrice, PLANS, getPlan } from "@/lib/plans";
import AnomeaMark from "./AnomeaMark";
import BadgeIcon, { type BadgeLike } from "./BadgeIcon";

interface InviteCode {
  id: string;
  code: string;
  usedBy: string | null;
  usedAt: string | null;
  createdAt: string;
  usedByUsername: string | null;
}

interface User {
  id: string;
  uid?: number | null;
  username: string;
  email: string;
  usernameChanges: number;
  isAdmin: boolean;
  createdAt: string;
  roles: string[];
  banned: boolean;
  hwid?: string | null;
}

function maskHwid(hwid: string): string {
  return hwid.length <= 18 ? hwid : `${hwid.slice(0, 12)}…${hwid.slice(-4)}`;
}

interface DllRelease {
  id: string;
  filename: string;
  version: string | null;
  size: number;
  sha256: string;
  isActive: boolean;
  createdAt: string;
  uploadedByUsername?: string | null;
}

/** 2.5 MiB raw -> ~3.5 MB base64, keeps each request under the hosting body limit. */
const DLL_CHUNK_SIZE = 2_621_440;

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

function fmtBytes(n: number): string {
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(2)} МБ`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} КБ`;
  return `${n} Б`;
}

const ASSIGNABLE: { id: string; label: string }[] = [
  { id: "media", label: "Медиа" },
  { id: "beta", label: "Бета тестер" },
];

interface UpdateEntry {
  id: string;
  title: string;
  description: string;
  version: string | null;
  tag: string;
  createdAt: string;
  authorUsername: string | null;
}

interface SubscriptionRow {
  id: string;
  userId: string;
  username: string | null;
  plan: string;
  price: number;
  status: string;
  expiresAt: string;
  createdAt: string;
  isActive: boolean;
}

type Tab = "invites" | "users" | "badges" | "updates" | "subscriptions" | "loader" | "dll";

const TABS: { id: Tab; label: string }[] = [
  { id: "invites", label: "Приглашения" },
  { id: "users", label: "Участники" },
  { id: "badges", label: "Значки" },
  { id: "updates", label: "Апдейт-лог" },
  { id: "subscriptions", label: "Подписки" },
  { id: "loader", label: "Лоадер" },
  { id: "dll", label: "DLL" },
];

const TAGS = ["Новое", "Улучшение", "Исправление", "Важное"];

const BADGE_COLORS = ["#a086ff", "#f59e0b", "#eab308", "#fb7185", "#ec4899", "#ef4444", "#fb923c", "#22c55e", "#14b8a6", "#38bdf8", "#6366f1", "#c084fc"];

interface BadgeUserRow { id: string; username: string; badgeIds: string[] }

const fmtDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" });

export default function AdminClient({ username }: { username: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("invites");
  const [invites, setInvites] = useState<InviteCode[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [updates, setUpdates] = useState<UpdateEntry[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [loading, setLoading] = useState(false);

  const [dlls, setDlls] = useState<DllRelease[]>([]);
  const [dllFile, setDllFile] = useState<File | null>(null);
  const [dllVersion, setDllVersion] = useState("");
  const [dllError, setDllError] = useState("");
  const [dllUploading, setDllUploading] = useState(false);
  const [dllProgress, setDllProgress] = useState(0);
  const dllInputRef = useRef<HTMLInputElement>(null);

  const [loaders, setLoaders] = useState<DllRelease[]>([]);
  const [loaderFile, setLoaderFile] = useState<File | null>(null);
  const [loaderVersion, setLoaderVersion] = useState("");
  const [loaderError, setLoaderError] = useState("");
  const [loaderUploading, setLoaderUploading] = useState(false);
  const [loaderProgress, setLoaderProgress] = useState(0);
  const loaderInputRef = useRef<HTMLInputElement>(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [badgeDefs, setBadgeDefs] = useState<BadgeLike[]>([]);
  const [badgeUsers, setBadgeUsers] = useState<BadgeUserRow[]>([]);
  const [badgeTargetUser, setBadgeTargetUser] = useState("");
  const [newBadgeEmoji, setNewBadgeEmoji] = useState("⭐");
  const [newBadgeTitle, setNewBadgeTitle] = useState("");
  const [newBadgeDesc, setNewBadgeDesc] = useState("");
  const [newBadgeColor, setNewBadgeColor] = useState("#a086ff");
  const [badgeMsg, setBadgeMsg] = useState("");
  const [badgeBusy, setBadgeBusy] = useState(false);

  const [grantPlan, setGrantPlan] = useState<Record<string, string>>({});
  const [grantDays, setGrantDays] = useState<Record<string, string>>({});
  const [grantingUser, setGrantingUser] = useState<string | null>(null);

  const [updTitle, setUpdTitle] = useState("");
  const [updDescription, setUpdDescription] = useState("");
  const [updVersion, setUpdVersion] = useState("");
  const [updTag, setUpdTag] = useState("Новое");
  const [updError, setUpdError] = useState("");
  const [updSaving, setUpdSaving] = useState(false);

  const fetchInvites = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/invites");
      const data = await res.json();
      setInvites(data.codes || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, subsRes] = await Promise.all([fetch("/api/admin/users"), fetch("/api/admin/subscriptions")]);
      const data = await usersRes.json();
      setUsers(data.users || []);
      if (subsRes.ok) {
        const subData = await subsRes.json();
        setSubscriptions(subData.subscriptions || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchDlls = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/dll");
      const data = await res.json().catch(() => ({}));
      setDlls(data.releases || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchLoaders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/loader");
      const data = await res.json().catch(() => ({}));
      setLoaders(data.releases || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchUpdates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/updates");
      const data = await res.json();
      setUpdates(data.updates || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchSubscriptions = useCallback(async () => {
    setLoading(true);
    try {
      const [subsRes, usersRes] = await Promise.all([fetch("/api/admin/subscriptions"), fetch("/api/admin/users")]);
      const data = await subsRes.json();
      setSubscriptions(data.subscriptions || []);
      const userData = await usersRes.json();
      setUsers(userData.users || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchBadges = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/badges");
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setBadgeDefs(data.badges || []);
        setBadgeUsers(data.users || []);
        setBadgeTargetUser((prev) => prev || (data.users?.[0]?.id ?? ""));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tab === "invites") fetchInvites();
    else if (tab === "users") fetchUsers();
    else if (tab === "badges") fetchBadges();
    else if (tab === "updates") fetchUpdates();
    else if (tab === "subscriptions") fetchSubscriptions();
    else if (tab === "loader") fetchLoaders();
    else fetchDlls();
  }, [tab, fetchInvites, fetchUsers, fetchUpdates, fetchSubscriptions, fetchBadges, fetchLoaders, fetchDlls]);

  const createBadge = async () => {
    setBadgeMsg("");
    setBadgeBusy(true);
    try {
      const res = await fetch("/api/admin/badges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", emoji: newBadgeEmoji, title: newBadgeTitle, description: newBadgeDesc, color: newBadgeColor }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBadgeMsg(data.error || "Не удалось создать значок");
        return;
      }
      setNewBadgeTitle("");
      setNewBadgeDesc("");
      setBadgeMsg(`Значок «${data.badge?.title}» создан`);
      await fetchBadges();
    } catch {
      setBadgeMsg("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setBadgeBusy(false);
    }
  };

  const toggleBadge = async (badgeId: string, owned: boolean) => {
    if (!badgeTargetUser) return;
    setBadgeMsg("");
    // Optimistic toggle, then reconcile with the server list.
    setBadgeUsers((prev) =>
      prev.map((u) =>
        u.id === badgeTargetUser
          ? { ...u, badgeIds: owned ? u.badgeIds.filter((b) => b !== badgeId) : [...u.badgeIds, badgeId] }
          : u
      )
    );
    try {
      const res = owned
        ? await fetch("/api/admin/badges", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: badgeTargetUser, badgeId }),
          })
        : await fetch("/api/admin/badges", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "grant", userId: badgeTargetUser, badgeId }),
          });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setBadgeMsg(data.error || "Не удалось изменить значок");
        await fetchBadges();
      }
    } catch {
      setBadgeMsg("Нет соединения. Попробуйте ещё раз.");
      await fetchBadges();
    }
  };

  const activeByUser = new Map<string, SubscriptionRow>();
  for (const s of subscriptions) {
    if (s.isActive && !activeByUser.has(s.userId)) activeByUser.set(s.userId, s);
  }

  const handleGenerateInvite = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/admin/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: 1 }),
      });
      if (res.ok) await fetchInvites();
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteInvite = async (id: string) => {
    setActionError("");
    try {
      const res = await fetch("/api/admin/invites", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setActionError(data.error || "Не удалось удалить приглашение");
        return;
      }
    } catch {
      setActionError("Нет соединения. Попробуйте ещё раз.");
      return;
    }
    await fetchInvites();
  };

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(null), 1800);
  };

  const handleGrant = async (userId: string) => {
    setActionError("");
    const days = Number(grantDays[userId]);
    if (grantDays[userId] && (!Number.isInteger(days) || days < 1 || days > 90)) {
      setActionError("Срок подписки: от 1 до 90 дней");
      return;
    }
    setGrantingUser(userId);
    try {
      const res = await fetch("/api/admin/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          grantDays[userId]
            ? { userId, days: Number(grantDays[userId]) }
            : { userId, planId: grantPlan[userId] || "month" },
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(data.error || "Не удалось выдать подписку");
        return;
      }
      setGrantDays((prev) => ({ ...prev, [userId]: "" }));
      await fetchUsers();
    } catch {
      setActionError("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setGrantingUser(null);
    }
  };

  const handleToggleRole = async (userId: string, role: string, has: boolean) => {
    setActionError("");
    const res = await fetch("/api/admin/roles", {
      method: has ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setActionError(data.error || "Не удалось изменить роль");
      return;
    }
    await fetchUsers();
  };

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [savingUser, setSavingUser] = useState(false);

  const handleSaveUser = async (userId: string) => {
    setSavingUser(true);
    setActionError("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          username: editName,
          email: editEmail,
          ...(editPassword ? { password: editPassword } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(json.error || "Не удалось сохранить пользователя");
        return;
      }
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId ? { ...u, username: editName.trim() || u.username, email: editEmail.trim() } : u,
        ),
      );
      setEditingId(null);
      setEditPassword("");
    } catch {
      setActionError("Нет соединения");
    } finally {
      setSavingUser(false);
    }
  };

  const handleBan = async (userId: string, banned: boolean, name: string) => {
    if (!banned && !window.confirm(`Заблокировать ${name}? Вход и доступ будут закрыты.`)) return;
    setActionError("");
    const res = await fetch("/api/admin/bans", {
      method: banned ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setActionError(data.error || "Не удалось изменить блокировку");
      return;
    }
    await fetchUsers();
  };

  const handleRevoke = async (userId: string) => {
    setActionError("");
    const res = await fetch("/api/admin/subscriptions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    if (!res.ok) {
      setActionError("Не удалось забрать подписку");
      return;
    }
    await fetchUsers();
  };

  const handleResetHwid = async (userId: string, name: string) => {
    if (
      !window.confirm(
        `Сбросить HWID для ${name}? Следующий вход в лоадер привяжет аккаунт к новому компьютеру.`
      )
    )
      return;
    setActionError("");
    const res = await fetch("/api/admin/hwid", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setActionError(data.error || "Не удалось сбросить HWID");
      return;
    }
    await fetchUsers();
  };

  const handleUploadDll = async () => {
    setDllError("");
    if (!dllFile) {
      setDllError("Выберите файл .dll");
      return;
    }
    if (!/\.dll$/i.test(dllFile.name)) {
      setDllError("Файл должен иметь расширение .dll");
      return;
    }
    if (dllFile.size === 0) {
      setDllError("Файл пустой");
      return;
    }
    setDllUploading(true);
    setDllProgress(0);
    try {
      const totalChunks = Math.max(1, Math.ceil(dllFile.size / DLL_CHUNK_SIZE));
      let uploadId: string | null = null;
      let finished = false;
      for (let i = 0; i < totalChunks; i++) {
        const slice = dllFile.slice(
          i * DLL_CHUNK_SIZE,
          Math.min(dllFile.size, (i + 1) * DLL_CHUNK_SIZE)
        );
        const data = arrayBufferToBase64(await slice.arrayBuffer());
        const res: Response = await fetch("/api/admin/dll/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            uploadId,
            filename: dllFile.name,
            version: dllVersion.trim() || undefined,
            size: dllFile.size,
            totalChunks,
            index: i,
            data,
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
          uploadId?: string;
          done?: boolean;
        };
        if (!res.ok) throw new Error(payload.error || "Не удалось загрузить DLL");
        if (payload.uploadId) uploadId = payload.uploadId;
        setDllProgress(Math.round(((i + 1) / totalChunks) * 100));
        if (payload.done) finished = true;
      }
      if (!finished) throw new Error("Загрузка не завершилась");
      setDllFile(null);
      setDllVersion("");
      if (dllInputRef.current) dllInputRef.current.value = "";
      await fetchDlls();
    } catch (e) {
      setDllError(e instanceof Error ? e.message : "Не удалось загрузить DLL");
    } finally {
      setDllUploading(false);
    }
  };

  const handleActivateDll = async (id: string) => {
    setDllError("");
    const res = await fetch("/api/admin/dll", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setDllError(data.error || "Не удалось сделать релиз активным");
      return;
    }
    await fetchDlls();
  };

  const handleDeleteDll = async (id: string, name: string, active: boolean) => {
    const question = active
      ? `Удалить активный DLL ${name}? Лоадер не сможет его скачать, пока вы не загрузите новый.`
      : `Удалить релиз ${name}?`;
    if (!window.confirm(question)) return;
    setDllError("");
    const res = await fetch("/api/admin/dll", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setDllError(data.error || "Не удалось удалить релиз");
      return;
    }
    await fetchDlls();
  };

  const handleUploadLoader = async () => {
    setLoaderError("");
    if (!loaderFile) {
      setLoaderError("Выберите файл .exe");
      return;
    }
    if (!/\.exe$/i.test(loaderFile.name)) {
      setLoaderError("Файл должен иметь расширение .exe");
      return;
    }
    if (loaderFile.size === 0) {
      setLoaderError("Файл пустой");
      return;
    }
    setLoaderUploading(true);
    setLoaderProgress(0);
    try {
      const totalChunks = Math.max(1, Math.ceil(loaderFile.size / DLL_CHUNK_SIZE));
      let uploadId: string | null = null;
      let finished = false;
      for (let i = 0; i < totalChunks; i++) {
        const slice = loaderFile.slice(
          i * DLL_CHUNK_SIZE,
          Math.min(loaderFile.size, (i + 1) * DLL_CHUNK_SIZE)
        );
        const data = arrayBufferToBase64(await slice.arrayBuffer());
        const res: Response = await fetch("/api/admin/loader/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            uploadId,
            filename: loaderFile.name,
            version: loaderVersion.trim() || undefined,
            size: loaderFile.size,
            totalChunks,
            index: i,
            data,
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
          uploadId?: string;
          done?: boolean;
        };
        if (!res.ok) throw new Error(payload.error || "Не удалось загрузить лоадер");
        if (payload.uploadId) uploadId = payload.uploadId;
        setLoaderProgress(Math.round(((i + 1) / totalChunks) * 100));
        if (payload.done) finished = true;
      }
      if (!finished) throw new Error("Загрузка не завершилась");
      setLoaderFile(null);
      setLoaderVersion("");
      if (loaderInputRef.current) loaderInputRef.current.value = "";
      await fetchLoaders();
    } catch (e) {
      setLoaderError(e instanceof Error ? e.message : "Не удалось загрузить лоадер");
    } finally {
      setLoaderUploading(false);
    }
  };

  const handleActivateLoader = async (id: string) => {
    setLoaderError("");
    const res = await fetch("/api/admin/loader", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setLoaderError(data.error || "Не удалось сделать релиз активным");
      return;
    }
    await fetchLoaders();
  };

  const handleDeleteLoader = async (id: string, name: string, active: boolean) => {
    const question = active
      ? `Удалить активный лоадер ${name}? Участники не смогут его скачать, пока вы не загрузите новый.`
      : `Удалить релиз ${name}?`;
    if (!window.confirm(question)) return;
    setLoaderError("");
    const res = await fetch("/api/admin/loader", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setLoaderError(data.error || "Не удалось удалить релиз");
      return;
    }
    await fetchLoaders();
  };

  const handleAddUpdate = async () => {
    setUpdError("");
    if (!updTitle.trim() || !updDescription.trim()) {
      setUpdError("Заполните заголовок и описание");
      return;
    }
    setUpdSaving(true);
    try {
      const res = await fetch("/api/updates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: updTitle.trim(),
          description: updDescription.trim(),
          version: updVersion.trim() || undefined,
          tag: updTag,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUpdError(data.error || "Не удалось добавить запись");
        return;
      }
      setUpdTitle("");
      setUpdDescription("");
      setUpdVersion("");
      await fetchUpdates();
    } catch {
      setUpdError("Нет соединения. Попробуйте ещё раз.");
    } finally {
      setUpdSaving(false);
    }
  };

  const handleDeleteUpdate = async (id: string) => {
    await fetch("/api/updates", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await fetchUpdates();
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const freeInvites = invites.filter((i) => !i.usedBy).length;
  const activeCount = subscriptions.filter((s) => s.isActive).length;
  const revenue = subscriptions.reduce((sum, s) => sum + (s.price || 0), 0);

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-4">
          <span className="font-display flex items-center gap-2.5 text-[15px] font-semibold text-[#f5f2fb]/90"><AnomeaMark />Anomea</span>
          <span className="label hidden sm:inline">Администрирование</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="btn btn-ghost rounded-full px-4 py-2 text-xs tracking-[0.15em] uppercase">
            Кабинет
          </Link>
          <span className="hidden text-xs text-[#958ea5] md:inline">{username}</span>
          <button
            onClick={handleLogout}
            className="btn btn-ghost rounded-full px-4 py-2 text-xs tracking-[0.15em] uppercase"
          >
            Выйти
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-16">
        <div className="fade-up mb-10">
          <h1 className="text-3xl font-medium tracking-[0.06em]">Панель владельца</h1>
        </div>

        <div className="fade-up delay-100 mb-10 grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            { label: "Участники", value: users.length, color: "#a086ff" },
            { label: "Свободные коды", value: freeInvites, color: "#38bdf8" },
            { label: "Активные подписки", value: activeCount, color: "#34d399" },
            { label: "Выручка", value: formatPrice(revenue), color: "#f59e0b" },
          ].map((s) => (
            <div key={s.label} className="card-quiet p-5">
              <p className="label mb-3 flex items-center gap-2">
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: s.color, boxShadow: `0 0 10px ${s.color}` }} />
                {s.label}
              </p>
              <p className="text-2xl font-medium">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="tabs mb-8">
          {TABS.map((t) => (
            <button key={t.id} data-active={tab === t.id} onClick={() => setTab(t.id)} className="tab">
              {t.label}
            </button>
          ))}
        </div>

        <hr className="glow-line mb-8" aria-hidden />

        {loading && <p className="py-10 text-center text-xs text-[#958ea5]">Загрузка...</p>}

        {/* Invites */}
        {tab === "invites" && !loading && (
          <section className="fade-in">
            <div className="mb-6 flex items-center justify-between">
              <p className="text-sm text-[#958ea5]">{freeInvites} свободных кодов</p>
              <button
                onClick={handleGenerateInvite}
                disabled={generating}
                className="btn btn-primary px-5 py-2.5 text-xs uppercase tracking-[0.15em]"
              >
                {generating ? "Создание..." : "Создать код"}
              </button>
            </div>
            {invites.length === 0 ? (
              <p className="card-quiet p-10 text-center text-sm text-[#958ea5]">Кодов пока нет</p>
            ) : (
              <div className="space-y-2">
                {invites.map((invite) => (
                  <div
                    key={invite.id}
                    className={`card-quiet flex items-center justify-between gap-4 p-4 ${invite.usedBy ? "opacity-50" : ""}`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-sm tracking-widest">{invite.code}</p>
                      <p className="mt-1 text-xs text-[#958ea5]">
                        {invite.usedBy
                          ? `Использован: ${invite.usedByUsername || "—"}${invite.usedAt ? " · " + fmtDate(invite.usedAt) : ""}`
                          : `Создан ${fmtDate(invite.createdAt)}`}
                      </p>
                    </div>
                    {!invite.usedBy && (
                      <div className="flex shrink-0 gap-2">
                        <button
                          onClick={() => handleCopy(invite.code)}
                          className="btn btn-ghost rounded-full px-4 py-2 text-xs"
                        >
                          {copied === invite.code ? "Скопировано" : "Копировать"}
                        </button>
                        <button
                          onClick={() => handleDeleteInvite(invite.id)}
                          className="btn btn-ghost rounded-full px-4 py-2 text-xs hover:text-[#e9a4af]"
                        >
                          Удалить
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Users + subscriptions */}
        {tab === "users" && !loading && (
          <section className="fade-in">
            {actionError && <p className="mb-4 text-xs text-[#e9a4af]">{actionError}</p>}
            {users.length === 0 ? (
              <p className="card-quiet p-10 text-center text-sm text-[#958ea5]">Участников пока нет</p>
            ) : (
              <div className="space-y-2">
                {users.map((user) => {
                  const active = activeByUser.get(user.id);
                  return (
                    <div
                      key={user.id}
                      className="card-quiet flex flex-col gap-4 p-4 md:flex-row md:items-center md:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm">{user.username}</p>
                          <span
                            title="UID: 0 — владелец, дальше по порядку регистрации"
                            className="rounded-full border border-[#b8a2ff]/25 bg-[#b8a2ff]/[0.08] px-2 py-0.5 font-mono text-[10px] tracking-[0.08em] text-[#d1c9e0]"
                          >
                            UID {user.uid ?? "—"}
                          </span>
                          {user.isAdmin && <span className="label text-[#b8a2ff]">владелец</span>}
                          {user.banned && <span className="label text-[#e9a4af]">заблокирован</span>}
                        </div>
                        <p className="mt-1 text-xs text-[#958ea5]">
                          {active ? `Подписка до ${fmtDate(active.expiresAt)}` : "Без подписки"} · в круге с{" "}
                          {fmtDate(user.createdAt)}
                        </p>
                        <p className="mt-1 text-xs text-[#958ea5]">
                          Почта: {user.email || "—"} · Пароль: •••••••• (зашифрован) · Смен ника: {user.usernameChanges ?? 0}/3
                        </p>
                        <p className="mt-1 text-xs text-[#958ea5]">
                          HWID: {user.hwid ? maskHwid(user.hwid) : "не привязан"}
                        </p>
                        <button
                          onClick={() => {
                            const opening = editingId !== user.id;
                            setEditingId(opening ? user.id : null);
                            if (opening) {
                              setEditName(user.username);
                              setEditEmail(user.email || "");
                              setEditPassword("");
                            }
                          }}
                          className="btn btn-ghost mt-2 rounded-full px-3 py-1.5 text-[11px]"
                        >
                          {editingId === user.id ? "Свернуть" : "✎ Изменить юзера"}
                        </button>
                        {editingId === user.id && (
                          <div className="mt-3 flex max-w-sm flex-col gap-2">
                            <input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Новый ник" className="field w-full px-3 py-2 text-xs" />
                            <input value={editEmail} onChange={(e) => setEditEmail(e.target.value)} placeholder="Почта" className="field w-full px-3 py-2 text-xs" />
                            <input value={editPassword} onChange={(e) => setEditPassword(e.target.value)} placeholder="Новый пароль (пусто — не менять)" className="field w-full px-3 py-2 text-xs" />
                            <div className="flex gap-2">
                              <button onClick={() => handleSaveUser(user.id)} disabled={savingUser} className="btn btn-sand rounded-full px-4 py-1.5 text-[11px]">
                                {savingUser ? "Сохранение…" : "Сохранить"}
                              </button>
                              <button onClick={() => setEditingId(null)} className="btn btn-ghost rounded-full px-4 py-1.5 text-[11px]">
                                Отмена
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                      {!user.isAdmin && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          {user.hwid && (
                            <button
                              onClick={() => handleResetHwid(user.id, user.username)}
                              className="btn btn-ghost rounded-full px-4 py-2 text-xs hover:text-[#e9a4af]"
                            >
                              Сбросить HWID
                            </button>
                          )}
                          <button
                            onClick={() => handleBan(user.id, user.banned, user.username)}
                            className={`btn rounded-full px-4 py-2 text-xs ${
                              user.banned ? "btn-sand" : "btn-ghost hover:text-[#e9a4af]"
                            }`}
                          >
                            {user.banned ? "Разблокировать" : "Заблокировать"}
                          </button>
                          {ASSIGNABLE.map((r) => {
                            const has = user.roles.includes(r.id);
                            return (
                              <button
                                key={r.id}
                                onClick={() => handleToggleRole(user.id, r.id, has)}
                                className={`btn rounded-full px-3 py-1.5 text-[11px] ${
                                  has ? "btn-sand" : "btn-ghost"
                                }`}
                              >
                                {has ? "✓ " : ""}
                                {r.label}
                              </button>
                            );
                          })}
                          {active ? (
                            <button
                              onClick={() => handleRevoke(user.id)}
                              className="btn btn-ghost rounded-full px-4 py-2 text-xs hover:text-[#e9a4af]"
                            >
                              Забрать
                            </button>
                          ) : (
                            <>
                              <select
                                value={grantPlan[user.id] || "month"}
                                onChange={(e) => setGrantPlan({ ...grantPlan, [user.id]: e.target.value })}
                                className="field px-3 py-2 text-xs"
                              >
                                {PLANS.map((p) => (
                                  <option key={p.id} value={p.id} className="bg-[#14121c]">
                                    {p.name}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                min={1}
                                max={90}
                                inputMode="numeric"
                                placeholder="Дней 1–90"
                                value={grantDays[user.id] || ""}
                                onChange={(e) => setGrantDays({ ...grantDays, [user.id]: e.target.value })}
                                className="field w-24 px-3 py-2 text-xs"
                                aria-label="Свои дни подписки (1-90)"
                              />
                              <button
                                onClick={() => handleGrant(user.id)}
                                disabled={grantingUser === user.id}
                                className="btn btn-sand rounded-full px-4 py-2 text-xs"
                              >
                                {grantingUser === user.id ? "..." : "Выдать"}
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {tab === "subscriptions" && !loading && (
          <section className="fade-in">
            {subscriptions.length === 0 ? (
              <p className="card-quiet p-10 text-center text-sm text-[#958ea5]">Подписок пока нет</p>
            ) : (
              <div className="space-y-2">
                {subscriptions.map((s) => (
                  <div key={s.id} className="card-quiet flex items-center justify-between gap-4 p-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm">{s.username || "—"}</p>
                        <span className={`label ${s.isActive ? "text-[#a9d8c0]" : "text-[#958ea5]"}`}>
                          {s.isActive ? "активна" : "истекла"}
                        </span>
                        {s.status === "granted" && <span className="label text-[#b8a2ff]">выдана владельцем</span>}
                      </div>
                      <p className="mt-1 text-xs text-[#958ea5]">
                        {getPlan(s.plan)?.name || s.plan} · {fmtDate(s.createdAt)} → {fmtDate(s.expiresAt)}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm">{formatPrice(s.price)}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Updates */}
        {/* Badges */}
        {tab === "badges" && !loading && (
          <section className="fade-in space-y-6">
            {badgeMsg && <p className="card-quiet p-4 text-center text-sm text-[#d1c9e0]">{badgeMsg}</p>}

            <div className="card p-6 md:p-7">
              <p className="label mb-1">Свои значки</p>
              <h3 className="mb-5 text-lg font-semibold">Создать значок со смайлом</h3>
              <div className="grid items-end gap-3 md:grid-cols-[90px_1fr_1.4fr_auto]">
                <div>
                  <label className="label mb-2 block" htmlFor="badge-emoji">Смайл</label>
                  <input id="badge-emoji" value={newBadgeEmoji} maxLength={8} onChange={(e) => setNewBadgeEmoji(e.target.value)} className="field h-12 w-full px-3 text-center text-xl" />
                </div>
                <div>
                  <label className="label mb-2 block" htmlFor="badge-title">Название</label>
                  <input id="badge-title" value={newBadgeTitle} maxLength={40} onChange={(e) => setNewBadgeTitle(e.target.value)} placeholder="Например: Легенда" className="field h-12 w-full px-4 text-sm" />
                </div>
                <div>
                  <label className="label mb-2 block" htmlFor="badge-desc">Описание</label>
                  <input id="badge-desc" value={newBadgeDesc} maxLength={160} onChange={(e) => setNewBadgeDesc(e.target.value)} placeholder="За что выдаётся…" className="field h-12 w-full px-4 text-sm" />
                </div>
                <button onClick={createBadge} disabled={badgeBusy} className="btn btn-primary h-12 rounded-full px-6 text-xs tracking-[0.1em]">
                  {badgeBusy ? "…" : "Создать"}
                </button>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#958ea5]">Цвет:</span>
                {BADGE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Цвет ${c}`}
                    onClick={() => setNewBadgeColor(c)}
                    className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 ${newBadgeColor === c ? "border-white" : "border-white/15"}`}
                    style={{ background: c }}
                  />
                ))}
                <span className="ml-3 inline-flex items-center gap-2 text-xs text-[#958ea5]">
                  Превью:
                  <BadgeIcon badge={{ id: "preview", emoji: newBadgeEmoji || "⭐", title: newBadgeTitle || "Значок", description: newBadgeDesc, color: newBadgeColor }} size="md" />
                </span>
              </div>
            </div>

            <div className="card p-6 md:p-7">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="label mb-1">Выдача</p>
                  <h3 className="text-lg font-semibold">Вручить или отнять значок</h3>
                </div>
                <select
                  value={badgeTargetUser}
                  onChange={(e) => setBadgeTargetUser(e.target.value)}
                  className="field h-11 px-4 text-sm"
                  aria-label="Участник"
                >
                  {badgeUsers.map((u) => (
                    <option key={u.id} value={u.id}>{u.username}</option>
                  ))}
                </select>
              </div>
              <p className="mb-5 text-xs leading-relaxed text-[#837b96]">
                Клик по значку переключает его для выбранного участника. Задания из вкладки «Задания и ачивки» вручаются автоматически,
                свои значки — вручную здесь.
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {badgeDefs.map((b) => {
                  const owned = badgeUsers.find((u) => u.id === badgeTargetUser)?.badgeIds.includes(b.id) ?? false;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => toggleBadge(b.id, owned)}
                      className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 ${
                        owned ? "bg-white/[0.05]" : "bg-white/[0.015] opacity-75 hover:opacity-100"
                      }`}
                      style={{ borderColor: owned ? `color-mix(in srgb, ${b.color} 50%, transparent)` : "rgba(255,255,255,0.08)" }}
                    >
                      <BadgeIcon badge={b} earned={owned} size="md" />
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-semibold text-[#f5f2fb]">{b.title}</span>
                        <span className="block text-[10px]" style={{ color: owned ? b.color : "#837b96" }}>
                          {owned ? "у участника есть" : "нет — клик выдаст"}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {tab === "updates" && !loading && (
          <section className="fade-in grid gap-8 md:grid-cols-5">
            <div className="card p-6 md:col-span-2 md:h-fit">
              <p className="label mb-3">Новая запись</p>
              <h2 className="mb-6 text-lg font-medium">Добавить в апдейт-лог</h2>
              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="Заголовок"
                  value={updTitle}
                  maxLength={120}
                  onChange={(e) => setUpdTitle(e.target.value)}
                  className="field w-full px-4 py-3 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Версия"
                    value={updVersion}
                    maxLength={20}
                    onChange={(e) => setUpdVersion(e.target.value)}
                    className="field w-full px-4 py-3 text-sm"
                  />
                  <select
                    value={updTag}
                    onChange={(e) => setUpdTag(e.target.value)}
                    className="field w-full px-4 py-3 text-sm"
                  >
                    {TAGS.map((t) => (
                      <option key={t} value={t} className="bg-[#14121c]">
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  placeholder="Описание"
                  value={updDescription}
                  maxLength={2000}
                  rows={5}
                  onChange={(e) => setUpdDescription(e.target.value)}
                  className="field w-full resize-y px-4 py-3 text-sm"
                />
                {updError && <p className="text-xs text-[#e9a4af]">{updError}</p>}
                <button
                  onClick={handleAddUpdate}
                  disabled={updSaving}
                  className="btn btn-primary mt-2 w-full py-3 text-xs uppercase tracking-[0.2em]"
                >
                  {updSaving ? "Публикация..." : "Опубликовать"}
                </button>
              </div>
            </div>

            <div className="space-y-3 md:col-span-3">
              {updates.length === 0 ? (
                <p className="card-quiet p-10 text-center text-sm text-[#958ea5]">Записей пока нет</p>
              ) : (
                updates.map((u) => (
                  <div key={u.id} className="card-quiet p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="label mb-2 text-[#b8a2ff]/80">
                          {u.tag}
                          {u.version ? ` · ${u.version}` : ""} · {fmtDate(u.createdAt)}
                        </p>
                        <h3 className="text-sm">{u.title}</h3>
                        <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-[#958ea5]">
                          {u.description}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteUpdate(u.id)}
                        className="btn btn-ghost shrink-0 rounded-full px-3 py-1.5 text-[11px] hover:text-[#e9a4af]"
                      >
                        Удалить
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* Loader.exe releases */}
        {tab === "loader" && !loading && (
          <section className="fade-in grid gap-8 md:grid-cols-5">
            <div className="card p-6 md:col-span-2 md:h-fit">
              <p className="label mb-3">Загрузка лоадера</p>
              <h2 className="mb-2 text-lg font-light">Новый релиз Loader.exe</h2>
              <p className="mb-6 text-xs leading-relaxed text-[#958ea5]">
                Добавлять лоадер может только владелец. Загруженный файл сразу становится активным
                и выдаётся в кабинете участников с подпиской. DLL в кабинете не раздаётся — её
                получает только лоадер (Bearer-токен + привязка HWID + активная подписка).
              </p>
              <div className="space-y-3">
                <input
                  ref={loaderInputRef}
                  type="file"
                  accept=".exe"
                  onChange={(e) => setLoaderFile(e.target.files?.[0] || null)}
                  className="block w-full cursor-pointer text-xs text-[#958ea5] file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-[#f5f2fb]/10 file:px-4 file:py-2 file:text-xs file:text-[#f5f2fb]"
                />
                {loaderFile && (
                  <p className="text-xs text-[#958ea5]">
                    {loaderFile.name} · {fmtBytes(loaderFile.size)}
                  </p>
                )}
                <input
                  type="text"
                  placeholder="Версия (например 1.0.2)"
                  value={loaderVersion}
                  maxLength={40}
                  onChange={(e) => setLoaderVersion(e.target.value)}
                  className="field w-full px-4 py-3 text-sm"
                />
                {loaderUploading && (
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#f5f2fb]/10">
                    <div className="h-full rounded-full bg-[#b8a2ff] transition-all" style={{ width: `${loaderProgress}%` }} />
                  </div>
                )}
                {loaderError && <p className="text-xs text-[#e9a4af]">{loaderError}</p>}
                <button
                  onClick={handleUploadLoader}
                  disabled={loaderUploading}
                  className="btn btn-primary mt-2 w-full py-3 text-xs uppercase tracking-[0.2em]"
                >
                  {loaderUploading ? `Загрузка ${loaderProgress}%` : "Загрузить лоадер"}
                </button>
              </div>
            </div>

            <div className="space-y-3 md:col-span-3">
              {loaders.length === 0 ? (
                <p className="card-quiet p-10 text-center text-sm text-[#958ea5]">Лоадер ещё не загружен</p>
              ) : (
                loaders.map((d) => (
                  <div key={d.id} className="card-quiet p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm">{d.filename}</p>
                          {d.version && <span className="label text-[#b8a2ff]">v{d.version}</span>}
                          {d.isActive ? (
                            <span className="label text-[#9db39a]">активен</span>
                          ) : (
                            <span className="label text-[#958ea5]">архив</span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[#958ea5]">
                          {fmtBytes(d.size)} · {fmtDate(d.createdAt)}
                          {d.uploadedByUsername ? ` · ${d.uploadedByUsername}` : ""}
                        </p>
                        <p className="mt-1 truncate font-mono text-[10px] text-[#958ea5]">sha256: {d.sha256}</p>
                      </div>
                      <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                        {!d.isActive && (
                          <button
                            onClick={() => handleActivateLoader(d.id)}
                            className="btn btn-sand rounded-full px-4 py-2 text-xs"
                          >
                            Сделать активным
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteLoader(d.id, d.filename, d.isActive)}
                          className="btn btn-ghost rounded-full px-4 py-2 text-xs hover:text-[#e9a4af]"
                        >
                          Удалить
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* Loader DLL releases */}
        {tab === "dll" && !loading && (
          <section className="fade-in grid gap-8 md:grid-cols-5">
            <div className="card p-6 md:col-span-2 md:h-fit">
              <p className="label mb-3">Загрузка DLL</p>
              <h2 className="mb-2 text-lg font-light">Новый релиз лоадера</h2>
              <p className="mb-6 text-xs leading-relaxed text-[#958ea5]">
                Добавлять DLL может только владелец. Загруженный файл сразу становится активным
                и выдаётся лоадеру участников с подпиской.
              </p>
              <div className="space-y-3">
                <input
                  ref={dllInputRef}
                  type="file"
                  accept=".dll"
                  onChange={(e) => setDllFile(e.target.files?.[0] || null)}
                  className="block w-full cursor-pointer text-xs text-[#958ea5] file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-[#f5f2fb]/10 file:px-4 file:py-2 file:text-xs file:text-[#f5f2fb]"
                />
                {dllFile && (
                  <p className="text-xs text-[#958ea5]">
                    {dllFile.name} · {fmtBytes(dllFile.size)}
                  </p>
                )}
                <input
                  type="text"
                  placeholder="Версия (например 1.0.2)"
                  value={dllVersion}
                  maxLength={40}
                  onChange={(e) => setDllVersion(e.target.value)}
                  className="field w-full px-4 py-3 text-sm"
                />
                {dllUploading && (
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#f5f2fb]/10">
                    <div className="h-full rounded-full bg-[#b8a2ff] transition-all" style={{ width: `${dllProgress}%` }} />
                  </div>
                )}
                {dllError && <p className="text-xs text-[#e9a4af]">{dllError}</p>}
                <button
                  onClick={handleUploadDll}
                  disabled={dllUploading}
                  className="btn btn-primary mt-2 w-full py-3 text-xs uppercase tracking-[0.2em]"
                >
                  {dllUploading ? `Загрузка ${dllProgress}%` : "Загрузить DLL"}
                </button>
              </div>
            </div>

            <div className="space-y-3 md:col-span-3">
              {dlls.length === 0 ? (
                <p className="card-quiet p-10 text-center text-sm text-[#958ea5]">DLL ещё не загружен</p>
              ) : (
                dlls.map((d) => (
                  <div key={d.id} className="card-quiet p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm">{d.filename}</p>
                          {d.version && <span className="label text-[#b8a2ff]">v{d.version}</span>}
                          {d.isActive ? (
                            <span className="label text-[#9db39a]">активен</span>
                          ) : (
                            <span className="label text-[#958ea5]">архив</span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[#958ea5]">
                          {fmtBytes(d.size)} · {fmtDate(d.createdAt)}
                          {d.uploadedByUsername ? ` · ${d.uploadedByUsername}` : ""}
                        </p>
                        <p className="mt-1 truncate font-mono text-[10px] text-[#958ea5]">sha256: {d.sha256}</p>
                      </div>
                      <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                        {!d.isActive && (
                          <button
                            onClick={() => handleActivateDll(d.id)}
                            className="btn btn-sand rounded-full px-4 py-2 text-xs"
                          >
                            Сделать активным
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteDll(d.id, d.filename, d.isActive)}
                          className="btn btn-ghost rounded-full px-4 py-2 text-xs hover:text-[#e9a4af]"
                        >
                          Удалить
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
