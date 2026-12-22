"use client";

import { AuthShell } from "@/components/auth-shell";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    const supabase = createClient();
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Heslo musí mať aspoň 8 znakov.");
      return;
    }
    if (password !== confirm) {
      setError("Heslá sa nezhodujú.");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setError("Nastavenie hesla zlyhalo. Skús si poslať nový odkaz.");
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
          <h1>Nové heslo</h1>
          <p className="text-sm text-ink-500">Nastav si nové heslo do portálu.</p>
        </div>

        <div className="space-y-1">
          <label className="label">Nové heslo</label>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input py-3"
          />
        </div>
        <div className="space-y-1">
          <label className="label">Zopakuj heslo</label>
          <input
            type="password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="input py-3"
          />
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full py-4 text-sm"
        >
          {loading ? "Ukladám…" : "Uložiť heslo"}
        </button>
      </form>
    </AuthShell>
  );
}
