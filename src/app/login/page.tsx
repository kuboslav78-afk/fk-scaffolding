"use client";

import { AuthShell } from "@/components/auth-shell";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    const supabase = createClient();
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError("Nesprávny email alebo heslo.");
      setLoading(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <AuthShell>

      <form
        onSubmit={handleSubmit}
        className="space-y-5"
      >

        <div className="space-y-2">
          <h1>Prihlásenie</h1>
          <p className="text-sm text-ink-500">FK Scaffolding, interný portál</p>
        </div>

        <div className="space-y-1">
          <label className="label">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input py-3"
          />
        </div>

        <div className="space-y-1">
          <label className="label">Heslo</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input py-3"
          />
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <div className="text-right">
          <Link href="/forgot-password" className="text-xs text-ink-500 hover:text-brand-400">
            Zabudnuté heslo?
          </Link>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full py-4 text-sm"
        >
          {loading ? "Prihlasujem…" : "Prihlásiť sa"}
        </button>
      </form>
    </AuthShell>
  );
}
