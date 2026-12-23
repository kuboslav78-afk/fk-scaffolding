"use client";

import { useActionState } from "react";
import { savePaymentRow, type RowState } from "@/app/(app)/admin/payroll/vykaz/actions";
import { formatMoney } from "@/lib/money";
import { formatIban } from "@/lib/iban";

export type PaymentRowData = {
  id: string;
  name: string;
  hours: number;
  unapprovedHours: number;
  missingRate: boolean;
  wage: number;
  paid: number;
  due: number;
  iban: string | null;
  qr: string | null;
};

export function PaymentRow({ row, index, month }: { row: PaymentRowData; index: number; month: string }) {
  const [state, action, pending] = useActionState<RowState, FormData>(savePaymentRow.bind(null, row.id, month), {});
  const formId = `pay-${row.id}`;
  const iban = row.iban ? formatIban(row.iban) : "";
  const paid = row.paid ? row.paid.toFixed(2).replace(".", ",") : "";

  return (
    <tr className="border-b border-ink-100 align-top text-sm">
      <td className="py-2.5 pr-3 text-ink-500">{index}.</td>
      <td className="py-2.5 pr-3 font-medium text-ink-900">
        {row.name}
        <div className="text-xs font-normal text-ink-500">{row.hours.toLocaleString("sk-SK")} h</div>
        {row.unapprovedHours > 0 && <span className="badge-warning no-print">Neschválené: {row.unapprovedHours} h</span>}
        {row.missingRate && <span className="badge-danger no-print">Chýba hodinovka</span>}
      </td>
      <td className="py-2.5 pr-3">
        <input
          form={formId}
          name="iban"
          // po uložení React formulár vyčistí; kľúč vráti aktuálnu hodnotu
          key={iban}
          defaultValue={iban}
          placeholder="IBAN"
          aria-label={`IBAN, ${row.name}`}
          autoComplete="off"
          className="input no-print w-64 font-mono text-xs"
        />
        <span className="hidden whitespace-nowrap font-mono text-xs print:inline">{iban}</span>
      </td>
      <td className="whitespace-nowrap py-2.5 pr-3 text-right">{formatMoney(row.wage)}</td>
      <td className="py-2.5 pr-3 text-right">
        <input
          form={formId}
          name="paid"
          key={paid}
          defaultValue={paid}
          inputMode="decimal"
          placeholder="0,00"
          aria-label={`Vyplatená mzda, ${row.name}`}
          className="input no-print w-28 text-right"
        />
        <span className="hidden print:inline">{formatMoney(row.paid)}</span>
      </td>
      <td className="whitespace-nowrap py-2.5 pr-3 text-right font-semibold text-ink-950">{formatMoney(row.due)}</td>
      <td className="no-print py-2.5">
        <form id={formId} action={action}>
          <button type="submit" disabled={pending} className="btn-secondary btn-sm">
            {pending ? "Ukladám…" : "Uložiť"}
          </button>
        </form>
        <p role="status" className={`text-xs ${state.error ? "text-red-400" : "text-emerald-400"}`}>
          {state.error ?? (state.ok ? "Uložené." : "")}
        </p>
        {row.qr && (
          <details className="mt-1">
            <summary className="cursor-pointer text-xs font-semibold uppercase text-ink-900">QR platba</summary>
            {/* eslint-disable-next-line @next/next/no-img-element -- data URL */}
            <img src={row.qr} alt={`QR platba, ${row.name}`} width={200} height={200} className="mt-2 max-w-none bg-white" />
          </details>
        )}
      </td>
    </tr>
  );
}
