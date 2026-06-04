"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Mode = "login" | "signup";

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // Update the form's action so the no-JS fallback hits the right endpoint.
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Something went wrong.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error — is the server running?");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      method="post"
      action={`/api/auth/${mode}`}
      className="space-y-4"
    >
      <div className="flex gap-2 p-1 bg-brand-green-darker/10 rounded-full text-sm">
        <button
          type="button"
          className={`flex-1 py-2 rounded-full transition ${
            mode === "login"
              ? "bg-brand-green text-white shadow"
              : "text-brand-green-darker"
          }`}
          onClick={() => setMode("login")}
        >
          Log in
        </button>
        <button
          type="button"
          className={`flex-1 py-2 rounded-full transition ${
            mode === "signup"
              ? "bg-brand-green text-white shadow"
              : "text-brand-green-darker"
          }`}
          onClick={() => setMode("signup")}
        >
          Sign up
        </button>
      </div>

      <label className="block">
        <span className="text-xs font-semibold uppercase tracking-wider text-brand-green-darker/70">
          Username
        </span>
        <input
          name="username"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          minLength={3}
          maxLength={32}
          className="mt-1 w-full rounded-xl border-2 border-brand-green-darker/30 bg-white/80 px-3 py-2 outline-none focus:border-brand-green"
        />
      </label>

      <label className="block">
        <span className="text-xs font-semibold uppercase tracking-wider text-brand-green-darker/70">
          Password
        </span>
        <input
          name="password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
          className="mt-1 w-full rounded-xl border-2 border-brand-green-darker/30 bg-white/80 px-3 py-2 outline-none focus:border-brand-green"
        />
      </label>

      {error && (
        <p className="text-sm text-red-700 bg-red-100 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl bg-brand-green hover:bg-brand-green-dark text-white font-semibold py-3 transition shadow-sm disabled:opacity-60"
      >
        {busy ? "Just a sec…" : mode === "login" ? "Log in" : "Create account"}
      </button>
    </form>
  );
}
