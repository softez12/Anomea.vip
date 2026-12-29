"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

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
  username: string;
  isAdmin: boolean;
  createdAt: string;
}

interface Props {
  username: string;
}

export default function AdminClient({ username }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"invites" | "users">("invites");
  const [invites, setInvites] = useState<InviteCode[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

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
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      setUsers(data.users || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tab === "invites") fetchInvites();
    else fetchUsers();
  }, [tab, fetchInvites, fetchUsers]);

  const handleGenerateInvite = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/admin/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: 1 }),
      });
      if (res.ok) {
        await fetchInvites();
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteInvite = async (id: string) => {
    await fetch("/api/admin/invites", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await fetchInvites();
  };

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const fmtDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  return (
    <div className="min-h-screen bg-[#080808] text-white">
      {/* Top nav */}
      <nav className="border-b border-white/8 flex items-center justify-between px-10 py-5">
        <div className="flex items-center gap-6">
          <div
            className="text-white font-light text-xl border border-white/40 w-9 h-9 flex items-center justify-center"
            style={{ letterSpacing: "0.05em" }}
          >
            N
          </div>
          <span
            className="text-white/30 text-[10px] font-light tracking-[0.3em] uppercase"
          >
            Admin Panel
          </span>
        </div>
        <div className="flex items-center gap-6">
          <span className="text-white/40 text-xs font-light tracking-[0.15em]">
            {username}
          </span>
          <button
            onClick={handleLogout}
            className="text-white/30 hover:text-white text-xs font-light tracking-[0.2em] uppercase transition-colors"
          >
            Sign Out
          </button>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="mb-8">
          <h1
            className="text-white font-extralight text-3xl mb-1"
            style={{ letterSpacing: "0.3em" }}
          >
            ADMIN
          </h1>
          <p className="text-white/30 text-xs tracking-[0.15em] uppercase">
            Manage the circle
          </p>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="border border-white/8 rounded-xl p-5 bg-white/[0.02]">
            <p className="text-white/30 text-[10px] tracking-[0.2em] uppercase mb-2">
              Total Invites
            </p>
            <p className="text-white text-3xl font-extralight">{invites.length}</p>
          </div>
          <div className="border border-white/8 rounded-xl p-5 bg-white/[0.02]">
            <p className="text-white/30 text-[10px] tracking-[0.2em] uppercase mb-2">
              Used
            </p>
            <p className="text-white text-3xl font-extralight">
              {invites.filter((i) => i.usedBy).length}
            </p>
          </div>
          <div className="border border-white/8 rounded-xl p-5 bg-white/[0.02]">
            <p className="text-white/30 text-[10px] tracking-[0.2em] uppercase mb-2">
              Members
            </p>
            <p className="text-white text-3xl font-extralight">{users.length}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 border-b border-white/8">
          <button
            onClick={() => setTab("invites")}
            className={`px-6 py-3 text-xs font-light tracking-[0.2em] uppercase transition-colors border-b-2 -mb-px ${
              tab === "invites"
                ? "border-white text-white"
                : "border-transparent text-white/30 hover:text-white/60"
            }`}
          >
            Invite Codes
          </button>
          <button
            onClick={() => setTab("users")}
            className={`px-6 py-3 text-xs font-light tracking-[0.2em] uppercase transition-colors border-b-2 -mb-px ${
              tab === "users"
                ? "border-white text-white"
                : "border-transparent text-white/30 hover:text-white/60"
            }`}
          >
            Members
          </button>
        </div>

        {/* Invites Tab */}
        {tab === "invites" && (
          <div>
            <div className="flex items-center justify-between mb-5">
              <p className="text-white/40 text-xs tracking-[0.1em]">
                {invites.filter((i) => !i.usedBy).length} available codes
              </p>
              <button
                onClick={handleGenerateInvite}
                disabled={generating}
                className="bg-white text-black text-xs font-light tracking-[0.2em] uppercase px-6 py-3 rounded-xl hover:bg-white/90 transition-colors disabled:opacity-60 flex items-center gap-2"
              >
                {generating ? (
                  "Generating..."
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    Generate Invite
                  </>
                )}
              </button>
            </div>

            {loading ? (
              <div className="text-center py-16 text-white/20 text-xs tracking-[0.2em] uppercase">
                Loading...
              </div>
            ) : invites.length === 0 ? (
              <div className="text-center py-16 border border-white/5 rounded-xl">
                <p className="text-white/20 text-xs tracking-[0.2em] uppercase">
                  No invite codes yet
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {invites.map((invite) => (
                  <div
                    key={invite.id}
                    className={`flex items-center justify-between p-4 rounded-xl border transition-colors ${
                      invite.usedBy
                        ? "border-white/5 bg-white/[0.015] opacity-60"
                        : "border-white/10 bg-white/[0.03] hover:border-white/20"
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={`w-2 h-2 rounded-full ${
                          invite.usedBy ? "bg-white/20" : "bg-white/60"
                        }`}
                      />
                      <div>
                        <p className="text-white font-mono text-sm tracking-widest">
                          {invite.code}
                        </p>
                        <p className="text-white/30 text-xs mt-0.5">
                          {invite.usedBy
                            ? `Used by ${invite.usedByUsername || "unknown"} · ${invite.usedAt ? fmtDate(invite.usedAt) : ""}`
                            : `Created ${fmtDate(invite.createdAt)}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {!invite.usedBy && (
                        <button
                          onClick={() => handleCopy(invite.code)}
                          className="text-white/30 hover:text-white text-xs tracking-[0.1em] uppercase transition-colors px-3 py-2 border border-white/10 rounded-lg hover:border-white/30"
                        >
                          {copied === invite.code ? "Copied!" : "Copy"}
                        </button>
                      )}
                      {!invite.usedBy && (
                        <button
                          onClick={() => handleDeleteInvite(invite.id)}
                          className="text-red-500/50 hover:text-red-400 text-xs tracking-[0.1em] uppercase transition-colors px-3 py-2 border border-red-500/10 rounded-lg hover:border-red-400/30"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Users Tab */}
        {tab === "users" && (
          <div>
            {loading ? (
              <div className="text-center py-16 text-white/20 text-xs tracking-[0.2em] uppercase">
                Loading...
              </div>
            ) : users.length === 0 ? (
              <div className="text-center py-16 border border-white/5 rounded-xl">
                <p className="text-white/20 text-xs tracking-[0.2em] uppercase">
                  No members yet
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {users.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between p-4 rounded-xl border border-white/8 bg-white/[0.02] hover:border-white/15 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center bg-white/5 text-white/60 text-sm font-light">
                        {user.username.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-white text-sm font-light">{user.username}</p>
                          {user.isAdmin && (
                            <span className="text-[9px] tracking-[0.2em] uppercase bg-white/10 text-white/60 px-2 py-0.5 rounded-full">
                              Admin
                            </span>
                          )}
                        </div>
                        <p className="text-white/30 text-xs mt-0.5">
                          Joined {fmtDate(user.createdAt)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
