import { DOC_TYPES, docStatus, type DocType } from "@/lib/documents";
import { formatDateShort } from "@/lib/dates";
import { DeleteDocumentButton } from "@/components/delete-document-button";

export type DocumentRow = {
  id: string;
  employeeName: string;
  docType: DocType;
  note: string | null;
  validUntil: string | null;
  fileUrl: string | null;
};

const STATUS = {
  expired: ["badge-danger", "Neplatný"],
  soon: ["badge-warning", "Čoskoro vyprší"],
  ok: ["badge-success", "Platný"],
  unlimited: ["badge-neutral", "Bez obmedzenia"],
} as const;

export function DocumentList({ rows, today, isAdmin }: { rows: DocumentRow[]; today: string; isAdmin: boolean }) {
  if (!rows.length) return <p className="text-sm text-ink-400">Zatiaľ žiadne doklady.</p>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-ink-200 text-left text-xs uppercase text-ink-500">
            {isAdmin && <th className="pb-2 pr-3">Pracovník</th>}
            <th className="pb-2 pr-3">Doklad</th>
            <th className="pb-2 pr-3">Platí do</th>
            <th className="pb-2 pr-3">Stav</th>
            <th className="pb-2" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const [badge, text] = STATUS[docStatus(r.validUntil, today)];
            return (
              <tr key={r.id} className="border-b border-ink-100 align-top">
                {isAdmin && <td className="py-2.5 pr-3 font-medium text-ink-900">{r.employeeName}</td>}
                <td className="py-2.5 pr-3 text-ink-900">
                  {DOC_TYPES[r.docType]}
                  {r.note && <div className="text-xs text-ink-500">{r.note}</div>}
                </td>
                <td className="whitespace-nowrap py-2.5 pr-3">{r.validUntil ? formatDateShort(r.validUntil) : "—"}</td>
                <td className="whitespace-nowrap py-2.5 pr-3">
                  <span className={badge}>{text}</span>
                </td>
                <td className="whitespace-nowrap py-2.5 text-right">
                  {r.fileUrl && (
                    <a href={r.fileUrl} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
                      Sken
                    </a>
                  )}
                  {isAdmin && <DeleteDocumentButton id={r.id} />}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
