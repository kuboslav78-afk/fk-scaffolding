"use client";

import { AuthShell } from "@/components/auth-shell";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function ForgotPasswordForm() {
  const expired = useSearchParams().get("expired");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    const supabase = createClient();
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });

    setLoading(false);
    if (error) {
      setError("Odoslanie zlyhalo, skús to o chvíľu znova.");
      return;
    }
    setSent(true);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5"
    >
      <div className="space-y-2">
        <h1>Zabudnuté heslo</h1>
        <p className="text-sm text-ink-500">Pošleme ti odkaz na nastavenie nového hesla.</p>
      </div>

      {expired && (
        <p className="text-sm text-red-400">Odkaz je neplatný alebo vypršal. Pošli si nový.</p>
      )}

      {sent ? (
        <p className="text-sm text-amber-400">
          Ak účet s týmto emailom existuje, poslali sme naň odkaz. Otvor ho v tom istom prehliadači.
        </p>
      ) : (
        <>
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
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full py-4 text-sm"
          >
            {loading ? "Odosielam…" : "Poslať odkaz"}
          </button>
        </>
      )}

      <div className="text-center">
        <Link href="/login" className="text-xs text-ink-500 hover:text-brand-400">
          Späť na prihlásenie
        </Link>
      </div>
    </form>
  );
}

export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <Suspense>
        <ForgotPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
