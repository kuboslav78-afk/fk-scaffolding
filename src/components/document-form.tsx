"use client";

import { useActionState } from "react";
import { addDocument, type DocFormState } from "@/app/(app)/doklady/actions";
import { DOC_TYPES, MAX_FILE_BYTES } from "@/lib/documents";

export function DocumentForm({ employees }: { employees: { id: string; full_name: string }[] }) {
  const [state, action, pending] = useActionState<DocFormState, FormData>(addDocument, {});

  return (
    <form
      action={action}
      // väčší súbor by server odmietol skôr, než by sa dostal k našej kontrole
      onSubmit={(e) => {
        const file = (e.currentTarget.elements.namedItem("file") as HTMLInputElement).files?.[0];
        if (file && file.size > MAX_FILE_BYTES) {
          e.preventDefault();
          alert("Súbor je väčší ako 4 MB. Zmenši ho a skús znova.");
        }
      }}
      className="grid gap-3 sm:grid-cols-2"
    >
      <label>
        <span className="label">Pracovník</span>
        <select name="employee_id" required defaultValue="" className="input">
          <option value="" disabled>
            Vyber pracovníka
          </option>
          {employees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.full_name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="label">Typ dokladu</span>
        <select name="doc_type" required className="input">
          {Object.entries(DOC_TYPES).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="label">Platí do (prázdne = neobmedzene)</span>
        <input type="date" name="valid_until" className="input" />
      </label>
      <label>
        <span className="label">Poznámka alebo číslo dokladu</span>
        <input type="text" name="note" className="input" />
      </label>
      <label className="sm:col-span-2">
        <span className="label">Sken (PDF, JPG, PNG do 4 MB, nepovinné)</span>
        <input type="file" name="file" accept="application/pdf,image/jpeg,image/png" className="block w-full text-sm" />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Ukladám…" : "Pridať doklad"}
        </button>
        <p role="status" className={`text-sm ${state.error ? "text-red-400" : "text-emerald-400"}`}>
          {state.error ?? (state.ok ? "Doklad uložený." : "")}
        </p>
      </div>
    </form>
  );
}
