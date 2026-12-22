"use client";

import { useRef, useState, useTransition } from "react";
import { createOrder, parseOrderPdfAction } from "@/app/(app)/admin/orders/actions";
import { todayISO } from "@/lib/dates";
import { formatThousands } from "@/lib/format";

function monthOf(iso: string) {
  return iso.slice(0, 7);
}

type Site = { id: string; name: string; project_number: string | null };

const NEW_SITE = "__new__";

export function OrderForm({ sites }: { sites: Site[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [isPending, startTransition] = useTransition();
  const [parseError, setParseError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [orderNumber, setOrderNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [workType, setWorkType] = useState("");
  const [siteId, setSiteId] = useState("");
  const [newSiteName, setNewSiteName] = useState("");
  const [creatingSite, setCreatingSite] = useState(false);
  const [projectNumber, setProjectNumber] = useState("");
  const [orderDate, setOrderDate] = useState(todayISO());
  const [displayMonth, setDisplayMonth] = useState(monthOf(todayISO()));
  const [monthOverridden, setMonthOverridden] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [handoverDate, setHandoverDate] = useState("");
  const [price, setPrice] = useState("");
  const [contribution, setContribution] = useState("");
  const [hours, setHours] = useState("");
  const [hourlyRate, setHourlyRate] = useState("");
  const [fullInvoice, setFullInvoice] = useState(false);

  function handleSiteSelect(value: string) {
    if (value === NEW_SITE) {
      setSiteId("");
      setCreatingSite(true);
      return;
    }
    setSiteId(value);
  }

  function recomputeHourlyPrice(nextHours: string, nextRate: string) {
    const h = parseFloat(nextHours);
    const r = parseFloat(nextRate);
    if (Number.isFinite(h) && Number.isFinite(r)) {
      const p = h * r;
      setPrice(p.toFixed(2));
      setContribution((p * 0.1).toFixed(2));
    }
  }

  function handlePdfChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setParseError(null);
    const formData = new FormData();
    formData.set("pdf", file);

    startTransition(async () => {
      const result = await parseOrderPdfAction(formData);
      if (result.error || !result.parsed) {
        setParseError(result.error ?? "Nepodarilo sa načítať údaje z PDF.");
        return;
      }

      const p = result.parsed;
      if (p.order_number) setOrderNumber(p.order_number);
      if (p.customer_name) setCustomerName(p.customer_name);
      if (p.work_type) setWorkType(p.work_type);
      if (p.order_date) {
        setOrderDate(p.order_date);
        setDisplayMonth(monthOf(p.order_date));
        setMonthOverridden(false);
      }
      if (p.start_date) setStartDate(p.start_date);
      if (p.handover_date) setHandoverDate(p.handover_date);
      if (p.price != null) setPrice(String(p.price));
      if (p.price != null) setContribution((p.price * 0.1).toFixed(2));

      const matchedSite = p.project_number
        ? sites.find((s) => s.project_number === p.project_number)
        : undefined;

      if (matchedSite) {
        setSiteId(matchedSite.id);
        setNewSiteName("");
        setCreatingSite(false);
      } else {
        setSiteId("");
        setNewSiteName(p.site_description ?? "");
        setProjectNumber(p.project_number ?? "");
      }
    });
  }

  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        // bez form action, aby sa pri chybe formulár nevynuloval a údaje zostali vyplnené
        e.preventDefault();
        setSubmitError(null);
        const formData = new FormData(e.currentTarget);
        startTransition(async () => {
          const res = await createOrder(formData);
          if (res?.error) setSubmitError(res.error);
        });
      }}
      className="space-y-3"
    >
      <div>
        <label className="label">Nahrať objednávku (PDF) — auto-vyplní polia</label>
        <input
          type="file"
          name="pdf"
          accept="application/pdf"
          onChange={handlePdfChange}
          className="block w-full text-sm"
        />
        <p className="mt-1 text-xs text-ink-400">Súbor sa uloží k objednávke pre spätné dohľadanie.</p>
        {isPending && <p className="label">Načítavam z PDF…</p>}
        {parseError && <p className="text-xs text-red-400">{parseError}</p>}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <input
          type="text"
          name="order_number"
          placeholder="Číslo objednávky"
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          className="input"
        />
        <select
          name="work_type"
          value={workType}
          onChange={(e) => setWorkType(e.target.value)}
          className="input"
        >
          <option value="">Typ práce</option>
          <option value="montaz">Montáž</option>
          <option value="demontaz">Demontáž</option>
          <option value="hodiny">Hodinovka (naviac hodiny)</option>
        </select>
      </div>

      <input
        type="text"
        name="customer_name"
        placeholder="Zákazník (voliteľné pri hodinovke)"
        value={customerName}
        onChange={(e) => setCustomerName(e.target.value)}
        className="input"
      />

      {siteId === "" && !newSiteName && !creatingSite ? (
        <select
          name="site_id"
          value={siteId}
          onChange={(e) => handleSiteSelect(e.target.value)}
          className="input"
        >
          <option value="">Bez stavby</option>
          <option value={NEW_SITE}>+ Nová stavba…</option>
          {sites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      ) : newSiteName || creatingSite ? (
        <div className="space-y-1 rounded-lg border border-amber-900/40 bg-amber-500/10 p-2">
          <p className="text-xs text-amber-300">
            {creatingSite
              ? "Nová stavba — zadaj jej názov:"
              : "V databáze sa nenašla zodpovedajúca stavba — vytvorí sa nová:"}
          </p>
          <input
            type="text"
            name="new_site_name"
            value={newSiteName}
            onChange={(e) => setNewSiteName(e.target.value)}
            placeholder="Názov stavby"
            required
            autoFocus={creatingSite}
            className="input"
          />
          <input type="hidden" name="project_number" value={projectNumber} />
          <button
            type="button"
            onClick={() => {
              setNewSiteName("");
              setSiteId("");
              setCreatingSite(false);
            }}
            className="text-xs text-ink-400 underline hover:text-ink-600"
          >
            radšej vybrať existujúcu stavbu
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <select
            name="site_id"
            value={siteId}
            onChange={(e) => handleSiteSelect(e.target.value)}
            className="input"
          >
            <option value="">Bez stavby</option>
            <option value={NEW_SITE}>+ Nová stavba…</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div>
          <label className="label">Dátum objednávky</label>
          <input
            type="date"
            name="order_date"
            required
            value={orderDate}
            onChange={(e) => {
              setOrderDate(e.target.value);
              if (!monthOverridden) setDisplayMonth(monthOf(e.target.value));
            }}
            className="input"
          />
        </div>
        <div>
          <label className="label">Zahrnúť do mesiaca</label>
          <input
            type="month"
            name="display_month"
            required
            value={displayMonth}
            onChange={(e) => {
              setDisplayMonth(e.target.value);
              setMonthOverridden(true);
            }}
            className="input"
          />
        </div>
        <div>
          <label className="label">Začiatok</label>
          <input
            type="date"
            name="start_date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="input"
          />
        </div>
        <div>
          <label className="label">Odovzdanie</label>
          <input
            type="date"
            name="handover_date"
            value={handoverDate}
            onChange={(e) => setHandoverDate(e.target.value)}
            className="input"
          />
        </div>
      </div>

      {workType === "hodiny" && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Počet hodín</label>
            <input
              type="number"
              step="0.5"
              name="hours"
              value={hours}
              onChange={(e) => {
                setHours(e.target.value);
                recomputeHourlyPrice(e.target.value, hourlyRate);
              }}
              className="input"
            />
          </div>
          <div>
            <label className="label">Sadzba (€/hod)</label>
            <input
              type="number"
              step="0.01"
              name="hourly_rate"
              value={hourlyRate}
              onChange={(e) => {
                setHourlyRate(e.target.value);
                recomputeHourlyPrice(hours, e.target.value);
              }}
              className="input"
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">
            {workType === "hodiny" ? "Suma spolu (€)" : "Cena objednávky (€)"}
          </label>
          <input
            type="number"
            step="0.01"
            name="price"
            value={price}
            onChange={(e) => {
              setPrice(e.target.value);
              const n = parseFloat(e.target.value);
              setContribution(Number.isFinite(n) ? (n * 0.1).toFixed(2) : "");
            }}
            className="input"
          />
        </div>
        <div>
          <label className="label">Príspevok SUKA 10% (€)</label>
          <input
            type="number"
            step="0.01"
            name="contribution_amount"
            value={contribution}
            onChange={(e) => setContribution(e.target.value)}
            className="input"
          />
        </div>
      </div>

      {workType !== "hodiny" && (
        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input
            type="checkbox"
            name="full_invoice"
            value="true"
            checked={fullInvoice}
            onChange={(e) => setFullInvoice(e.target.checked)}
          />
          Fakturovať 100% (bez 20% zrážky pre Petra)
        </label>
      )}

      {!!parseFloat(price) && workType !== "hodiny" && (
        <p className="label">
          Moja faktúra {fullInvoice ? "(100%)" : "(Peter si necháva 20%)"}:{" "}
          {formatThousands(parseFloat(price) * (fullInvoice ? 1 : 0.8))} € — vytvor ju nižšie po
          uložení objednávky
        </p>
      )}
      {!!parseFloat(price) && workType === "hodiny" && (
        <p className="label">
          Suma na faktúru vieš dole prípadne znížiť o 20% (Peter) — je to individuálne podľa
          dohody
        </p>
      )}

      <label className="flex items-center gap-2 text-sm text-ink-700">
        <input type="checkbox" name="peter_invoice_issued" value="true" />
        Dátum vystavenia už poznám (splatnosti sedia)
      </label>

      <textarea
        name="description"
        placeholder="Popis práce (voliteľné)"
        rows={2}
        className="input"
      />

      <textarea
        name="note"
        placeholder="Poznámka"
        rows={2}
        className="input"
      />

      {submitError && (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400" role="alert">
          {submitError}
        </p>
      )}

      <button type="submit" disabled={isPending} className="btn-primary">
        {isPending ? "Ukladám…" : "Vytvoriť objednávku"}
      </button>
    </form>
  );
}
