import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/get-profile";
import { OrdersSubnav } from "@/components/orders-subnav";
import { InvoicePrepForm } from "@/components/invoice-prep-form";
import { DeleteContactButton } from "@/components/delete-contact-button";
import { isoWeekNumber } from "@/lib/dates";
import { computeInvoiceAmount } from "@/lib/order-amount";
import { getInvoiceExtraRecipient, getPaymentTermDays } from "@/lib/settings";
import { addContact, updateInvoiceExtraRecipient, updatePaymentTermDays } from "./actions";

// Číslo zmluvy = posledné 3 číslice (080), od čísla 1000 posledné 4 (1080).
function contractLabel(orderNumber: string) {
  const last4 = orderNumber.slice(-4);
  return last4.length === 4 && last4.startsWith("0") ? last4.slice(1) : last4;
}

export default async function InvoicePrepPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "admin") redirect("/dashboard");

  const supabase = await createClient();
  const paymentTermDays = await getPaymentTermDays();
  const extraRecipient = await getInvoiceExtraRecipient();

  const [{ data: orders }, { data: invoices }, { data: contacts }] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, order_number, customer_name, price, work_type, hours, hourly_rate, full_invoice, order_date, peter_invoice_issued, peter_invoice_date, prep_sent, sites(name, short_name)"
      )
      .order("order_date", { ascending: false }),
    supabase.from("invoices").select("order_id"),
    supabase.from("email_contacts").select("id, name, email").order("name"),
  ]);

  const invoicedOrderIds = new Set((invoices ?? []).map((i) => i.order_id));
  const uninvoicedOrders = (orders ?? [])
    .filter((o) => !invoicedOrderIds.has(o.id) && o.peter_invoice_issued && o.peter_invoice_date)
    .map((o) => {
      const isHourly = o.work_type === "hodiny";
      const invoiceAmount = computeInvoiceAmount(o);
      // @ts-expect-error supabase join shape
      const siteName: string = o.sites?.short_name || o.sites?.name || "bez stavby";
      const defaultLabel =
        isHourly && !o.order_number
          ? `KW ${isoWeekNumber(o.order_date)} — ${siteName} — ${o.hours ?? "?"}h`
          : o.order_number
            ? contractLabel(o.order_number)
            : "";
      return {
        id: o.id,
        order_number: o.order_number,
        customer_name: o.customer_name,
        invoiceAmount,
        issuedDate: o.peter_invoice_issued ? o.peter_invoice_date : null,
        prepSent: o.prep_sent,
        defaultLabel,
        siteName,
      };
    });

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 md:px-8 md:py-8">
      <h1 className="text-2xl font-semibold text-ink-900">Objednávky</h1>

      <OrdersSubnav active="prep" />

      <div>
        <h2 className="mb-1 font-semibold text-ink-900">Podklady pre faktúry</h2>
        <p className="text-sm text-ink-500">
          Objednávka sa tu zobrazí až po nastavení dátumu vystavenia priamo v Objednávkach (tlačidlo
          "označiť"). Vyber ktoré poslať a priprav email pre účtovníčku.
        </p>
      </div>

      <InvoicePrepForm orders={uninvoicedOrders} contacts={contacts ?? []} adminName={profile.full_name}
        paymentTermDays={paymentTermDays}
      />

      <div className="card space-y-3 p-5">
        <h2 className="font-semibold text-ink-900">Splatnosť faktúr</h2>
        <p className="text-sm text-ink-500">
          Počet dní od dátumu vystavenia. Platí pre všetky nové podklady a faktúry; už uložené faktúry sa nemenia.
        </p>
        <form action={updatePaymentTermDays} className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            name="days"
            min={1}
            max={365}
            step={1}
            defaultValue={paymentTermDays}
            required
            className="input w-24"
          />
          <span className="text-sm text-ink-700">dní</span>
          <button type="submit" className="btn-primary btn-sm">
            Uložiť
          </button>
        </form>
      </div>

      <div className="card space-y-3 p-5">
        <h2 className="font-semibold text-ink-900">Kópia faktúr</h2>
        <p className="text-sm text-ink-500">
          Faktúry odosielané Petrovi cez Resend sa pošlú v kópii aj na tento email. Prázdne pole = bez kópie.
        </p>
        <form action={updateInvoiceExtraRecipient} className="flex flex-wrap items-center gap-2">
          <input
            type="email"
            name="email"
            defaultValue={extraRecipient}
            placeholder="email@example.sk"
            className="input min-w-[220px] flex-1"
          />
          <button type="submit" className="btn-primary btn-sm">
            Uložiť
          </button>
        </form>
      </div>

      <div className="card space-y-3 p-5">
        <h2 className="font-semibold text-ink-900">Kontakty</h2>
        <ul className="divide-y divide-ink-100 text-sm">
          {contacts?.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-ink-700">
                {c.name} <span className="text-ink-400">({c.email})</span>
              </span>
              <DeleteContactButton contactId={c.id} />
            </li>
          ))}
          {!contacts?.length && <li className="py-2 text-ink-400">Zatiaľ žiadne kontakty.</li>}
        </ul>
        <form action={addContact} className="flex flex-wrap gap-2 border-t border-ink-100 pt-3">
          <input type="text" name="name" placeholder="Meno (napr. Andrea, Peter)" required className="input flex-1 min-w-[160px]" />
          <input type="email" name="email" placeholder="Email" required className="input flex-1 min-w-[200px]" />
          <button type="submit" className="btn-primary btn-sm shrink-0">
            + Pridať kontakt
          </button>
        </form>
      </div>
    </div>
  );
}
