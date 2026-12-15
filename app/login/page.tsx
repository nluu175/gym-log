"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return setError("Enter your passcode");
    setBusy(true);
    setError(null);
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    setBusy(false);
    if (res.ok) return router.replace("/");
    const data = await res.json().catch(() => ({}));
    setError(data.error ?? "Couldn't sign in");
  }

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <form onSubmit={submit} className="flex w-full max-w-xs flex-col gap-3">
        <h1 className="mb-2 text-2xl font-semibold tracking-tight">Gym log</h1>
        <input
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setError(null);
          }}
          placeholder="Passcode"
          aria-label="Passcode"
          className="rounded-xl bg-zinc-900 px-4 py-3 outline-none focus:ring-1 focus:ring-zinc-600"
        />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button disabled={busy} className="rounded-xl bg-lime-300 py-3 font-semibold text-zinc-950 disabled:opacity-60">
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
