import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/get-profile";
import { MONTH_NAMES, parseMonthParam, monthParamString, monthRange } from "@/lib/month";
import { paymentQrDataUrl } from "@/lib/payment-qr";
import { PaymentTable } from "@/components/payment-table";
import type { PaymentRowData } from "@/components/payment-row";
import { PrintButton } from "@/components/print-button";

export default async function PaymentOrderPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "admin") redirect("/dashboard");

  const { month } = await searchParams;
  const { year, monthIndex } = parseMonthParam(month);
  const { rangeStart, rangeEnd, prevParam, nextParam } = monthRange(year, monthIndex);
  const monthParam = monthParamString(year, monthIndex);
  // tvar používaný v doterajšej evidencii: rok, 00, mesiac
  const variableSymbol = `${year}00${String(monthIndex + 1).padStart(2, "0")}`;
  const monthLabel = `${MONTH_NAMES[monthIndex]} ${year}`;

  const supabase = await createClient();
  const [employees, hours, banks, paidRows, accommodations] = await Promise.all([
    supabase.from("profiles").select("id, full_name, hourly_rate").in("role", ["employee", "foreman"]).order("full_name"),
    supabase
      .from("work_hours")
      .select("employee_id, hours_worked, approved")
      .gte("work_date", rangeStart)
      .lt("work_date", rangeEnd),
    supabase.from("employee_bank").select("employee_id, iban"),
    supabase.from("payroll_paid").select("employee_id, amount").eq("month", rangeStart),
    supabase.from("accommodation_costs").select("amount").eq("month", rangeStart),
  ]);
  // radšej nič než príkaz s neúplnými sumami
  const failed = [employees, hours, banks, paidRows, accommodations].some((r) => r.error);

  const ibans = new Map((banks.data ?? []).map((b) => [b.employee_id, b.iban as string]));
  const paidBy = new Map((paidRows.data ?? []).map((p) => [p.employee_id, Number(p.amount)]));

  const rows: PaymentRowData[] = await Promise.all(
    (failed ? [] : (employees.data ?? [])).map(async (e) => {
      const own = (hours.data ?? []).filter((h) => h.employee_id === e.id);
      const total = own.reduce((sum, h) => sum + h.hours_worked, 0);
      const wageCents = Math.round(total * (e.hourly_rate ?? 0) * 100);
      const paid = paidBy.get(e.id) ?? 0;
      const dueCents = wageCents - Math.round(paid * 100);
      const iban = ibans.get(e.id) ?? null;

      return {
        id: e.id,
        name: e.full_name,
        hours: total,
        unapprovedHours: own.filter((h) => !h.approved).reduce((sum, h) => sum + h.hours_worked, 0),
        missingRate: total > 0 && e.hourly_rate == null,
        wage: wageCents / 100,
        paid,
        due: dueCents / 100,
        iban,
        qr:
          iban && dueCents > 0
            ? await paymentQrDataUrl({
                iban,
                amountCents: dueCents,
                variableSymbol,
                name: e.full_name,
                note: `Výplata ${monthLabel}`,
              })
            : null,
      };
    })
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8 md:py-8">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href={`/admin/payroll?month=${monthParam}`} className="btn-ghost btn-sm">
          ← Späť na výplaty
        </Link>
        <div className="flex items-center gap-1">
          <Link href={`/admin/payroll/vykaz?month=${prevParam}`} className="btn-ghost btn-sm px-2">
            ←
          </Link>
          <Link href={`/admin/payroll/vykaz?month=${nextParam}`} className="btn-ghost btn-sm px-2">
            →
          </Link>
          <PrintButton />
        </div>
      </div>

      <div>
        <h1 className="text-2xl font-semibold text-ink-900">Hromadný príkaz</h1>
        <p className="mt-1 text-sm text-ink-700">
          {monthLabel} · variabilný symbol {variableSymbol}
        </p>
      </div>

      {failed ? (
        <p className="text-sm text-red-400">Príkaz sa nepodarilo načítať.</p>
      ) : (
        <PaymentTable
          rows={rows}
          month={rangeStart}
          accommodation={(accommodations.data ?? []).reduce((sum, a) => sum + a.amount, 0)}
        />
      )}
    </div>
  );
}
