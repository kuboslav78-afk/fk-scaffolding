import { PaymentRow, type PaymentRowData } from "@/components/payment-row";
import { formatMoney } from "@/lib/money";

export function PaymentTable({
  rows,
  month,
  accommodation,
}: {
  rows: PaymentRowData[];
  month: string;
  accommodation: number;
}) {
  if (!rows.length) return <p className="text-sm text-ink-400">Zatiaľ žiadni zamestnanci.</p>;

  // sčítavame v centoch, nech nevznikajú zaokrúhľovacie chyby
  const sum = (key: "wage" | "due") => rows.reduce((s, r) => s + Math.round(r[key] * 100), 0) / 100;
  const hours = rows.reduce((s, r) => s + r.hours, 0);
  const totals = [
    ["Suma na úhradu spolu", formatMoney(sum("due"))],
    ["Ubytovanie spolu", formatMoney(accommodation)],
    ["Výplaty spolu", formatMoney(sum("wage"))],
    ["Hodiny spolu", hours.toLocaleString("sk-SK")],
  ];

  return (
    <>
      <div className="card overflow-x-auto p-5">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-ink-200 text-left text-xs font-medium uppercase text-ink-500">
              <th className="pb-2 pr-3">P. č.</th>
              <th className="pb-2 pr-3">Meno a priezvisko</th>
              <th className="pb-2 pr-3">Číslo účtu – IBAN</th>
              <th className="pb-2 pr-3 text-right">Výplata celkom</th>
              <th className="pb-2 pr-3 text-right">Vyplatená mzda</th>
              <th className="pb-2 pr-3 text-right">Suma k úhrade</th>
              <th className="no-print pb-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <PaymentRow key={r.id} row={r} index={i + 1} month={month} />
            ))}
          </tbody>
        </table>
      </div>

      <dl className="card ml-auto max-w-sm divide-y divide-ink-100 p-4">
        {totals.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-1.5 text-sm">
            <dt className="text-ink-700">{label}</dt>
            <dd className="font-semibold text-ink-950">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
