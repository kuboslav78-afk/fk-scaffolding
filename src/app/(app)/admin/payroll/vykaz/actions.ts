"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/get-profile";
import { isValidIban, normalizeIban } from "@/lib/iban";

export type RowState = { error?: string; ok?: boolean };

export async function savePaymentRow(
  employeeId: string,
  month: string,
  _prev: RowState,
  formData: FormData
): Promise<RowState> {
  const requester = await getProfile();
  if (requester?.role !== "admin") return { error: "Nemáš oprávnenie." };

  const iban = normalizeIban(String(formData.get("iban") ?? ""));
  if (iban && !isValidIban(iban)) return { error: "IBAN nie je platný." };

  const rawPaid = String(formData.get("paid") ?? "").replace(/\s+/g, "").replace(",", ".");
  const paid = rawPaid ? Number(rawPaid) : 0;
  if (!Number.isFinite(paid) || paid < 0) return { error: "Vyplatená mzda nie je číslo." };

  const supabase = await createClient();
  const results = await Promise.all([
    iban
      ? supabase.from("employee_bank").upsert({ employee_id: employeeId, iban, updated_at: new Date().toISOString() })
      : supabase.from("employee_bank").delete().eq("employee_id", employeeId),
    paid
      ? supabase.from("payroll_paid").upsert({ employee_id: employeeId, month, amount: paid })
      : supabase.from("payroll_paid").delete().eq("employee_id", employeeId).eq("month", month),
  ]);

  const failed = results.find((r) => r.error)?.error;
  if (failed) {
    console.error("save payment row failed:", failed.message);
    return { error: "Nepodarilo sa uložiť." };
  }

  revalidatePath("/admin/payroll/vykaz");
  return { ok: true };
}
