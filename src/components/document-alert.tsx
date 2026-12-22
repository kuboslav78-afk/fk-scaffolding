import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/dates";
import { docStatus } from "@/lib/documents";

/** Upozornenie na nástenke; keď nie je čo riešiť, nevykreslí nič. */
export async function DocumentAlert() {
  const supabase = await createClient();
  const { data } = await supabase.from("employee_documents").select("valid_until").not("valid_until", "is", null);

  const today = todayISO();
  const statuses = (data ?? []).map((d) => docStatus(d.valid_until, today));
  const expired = statuses.filter((s) => s === "expired").length;
  const soon = statuses.filter((s) => s === "soon").length;
  if (!expired && !soon) return null;

  return (
    <Link href="/doklady" className="card flex flex-wrap items-center justify-between gap-3 p-4">
      <span className="font-semibold text-ink-900">Doklady pracovníkov</span>
      <span className="flex gap-2">
        {!!expired && <span className="badge-danger">Neplatné: {expired}</span>}
        {!!soon && <span className="badge-warning">Čoskoro vyprší: {soon}</span>}
      </span>
    </Link>
  );
}
