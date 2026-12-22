"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProfile } from "@/lib/get-profile";
import { parseOrderPdf } from "@/lib/parse-order-pdf";
import { getResendClient, RESEND_FROM_EMAIL } from "@/lib/resend";
import { formatThousands } from "@/lib/format";
import { getInvoiceExtraRecipient } from "@/lib/settings";

async function uploadOrderPdf(orderId: string, pdf: File) {
  const admin = createAdminClient();
  const path = `${orderId}/${Date.now()}-${pdf.name}`;
  const { error: uploadError } = await admin.storage.from("order-pdfs").upload(path, pdf);
  if (uploadError) {
    console.error("order pdf upload failed:", uploadError);
    return;
  }
  await admin.from("orders").update({ pdf_path: path }).eq("id", orderId);
}

export async function parseOrderPdfAction(formData: FormData) {
  const requester = await getProfile();
  if (requester?.role !== "admin") return { error: "Nemáš oprávnenie." };

  const file = formData.get("pdf");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Vyber PDF súbor." };
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseOrderPdf(buffer);
    return { parsed };
  } catch (err) {
    console.error("parseOrderPdf failed:", err);
    return { error: "PDF sa nepodarilo prečítať." };
  }
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Vráti id vybranej stavby; ak je zadaný názov novej stavby, nájde existujúcu s rovnakým názvom alebo ju vytvorí. */
async function resolveSiteId(supabase: Supabase, formData: FormData) {
  let siteId = String(formData.get("site_id") ?? "");
  const newSiteName = String(formData.get("new_site_name") ?? "").trim();

  if (!siteId && newSiteName) {
    // Stavba s rovnakým názvom už existuje → použiť ju namiesto duplikátu.
    const { data: existingSite } = await supabase
      .from("sites")
      .select("id")
      .eq("name", newSiteName)
      .limit(1)
      .maybeSingle();

    if (existingSite) {
      siteId = existingSite.id;
    } else {
      const { data: newSite } = await supabase
        .from("sites")
        .insert({
          name: newSiteName,
          project_number: formData.get("project_number") || null,
        })
        .select("id")
        .single();
      siteId = newSite?.id ?? "";
    }
  }

  return siteId;
}

export async function createOrder(formData: FormData): Promise<{ error: string } | undefined> {
  const requester = await getProfile();
  if (requester?.role !== "admin") return { error: "Nemáš oprávnenie." };

  const supabase = await createClient();

  const siteId = await resolveSiteId(supabase, formData);

  const orderDate = String(formData.get("order_date") ?? "");
  const displayMonth = String(formData.get("display_month") ?? "") || orderDate.slice(0, 7);

  const { data: inserted, error: insertError } = await supabase
    .from("orders")
    .insert({
      order_number: formData.get("order_number") || null,
      customer_name: formData.get("customer_name") || null,
      site_id: siteId || null,
      work_type: formData.get("work_type") || null,
      order_date: orderDate,
      display_month: displayMonth,
      start_date: formData.get("start_date") || null,
      handover_date: formData.get("handover_date") || null,
      price: formData.get("price") || null,
      contribution_amount: formData.get("contribution_amount") || null,
      hours: formData.get("hours") || null,
      hourly_rate: formData.get("hourly_rate") || null,
      peter_invoice_issued: formData.get("peter_invoice_issued") === "true",
      peter_invoice_date:
        formData.get("peter_invoice_issued") === "true" ? formData.get("peter_invoice_date") || null : null,
      full_invoice: formData.get("full_invoice") === "true",
      description: formData.get("description") || null,
      note: formData.get("note") || null,
      created_by: requester.id,
    })
    .select("id")
    .single();

  if (insertError || !inserted) {
    console.error("createOrder insert failed:", insertError);
    return { error: `Objednávku sa nepodarilo uložiť: ${insertError?.message ?? "neznáma chyba"}` };
  }

  const pdf = formData.get("pdf");
  if (pdf instanceof File && pdf.size > 0) {
    await uploadOrderPdf(inserted.id, pdf);
  }

  revalidatePath("/admin/orders");
  redirect(displayMonth ? `/admin/orders?month=${displayMonth}` : "/admin/orders");
}

export async function createInvoice(formData: FormData) {
  const requester = await getProfile();
  if (requester?.role !== "admin") return;

  const supabase = await createClient();

  await supabase.from("invoices").insert({
    order_id: formData.get("order_id"),
    invoice_number: formData.get("invoice_number"),
    amount: formData.get("amount"),
    issued_date: formData.get("issued_date"),
    due_date: formData.get("due_date") || null,
    created_by: requester.id,
  });

  revalidatePath("/admin/orders");
  revalidatePath("/admin/orders/invoices");
  redirect("/admin/orders/invoices");
}

export async function toggleInvoiceGroupFlag(ids: string[], field: "sent" | "paid", value: boolean) {
  const requester = await getProfile();
  if (requester?.role !== "admin") return;
  if (!ids.length) return;

  const supabase = await createClient();
  await supabase
    .from("invoices")
    .update({ [field]: value })
    .in("id", ids);

  revalidatePath("/admin/orders");
  revalidatePath("/admin/orders/invoices");
}

/**
 * Pošle Petrovi jeden email so všetkými vybranými faktúrami naraz (každá ako samostatná príloha PDF).
 * Faktúra s viacerými objednávkami (rovnaké invoice_number) má v DB viac riadkov, ale fyzicky je to
 * jeden dokument — zoskupíme podľa invoice_number, aby sa PDF neposielalo/neoznačovalo duplicitne.
 */
export async function sendGroupedInvoicesToPeter(
  invoiceNumbers: string[]
): Promise<{ ok: true; sent: number } | { ok: false; error: string }> {
  const requester = await getProfile();
  if (requester?.role !== "admin") return { ok: false, error: "Nemáš oprávnenie." };
  if (!invoiceNumbers.length) return { ok: false, error: "Nič nie je vybrané." };

  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("invoices")
    .select("id, invoice_number, amount, issued_date, due_date, pdf_path, orders(order_number, customer_name)")
    .in("invoice_number", invoiceNumbers);

  if (!rows?.length) return { ok: false, error: "Faktúry sa nenašli." };

  const { data: contacts } = await supabase.from("email_contacts").select("name, email");
  const peter = contacts?.find((c) => c.name.toLowerCase().includes("peter"));
  if (!peter) return { ok: false, error: 'Nie je nastavený kontakt "Peter" (Podklady pre FA → Kontakty).' };

  const resend = getResendClient();
  if (!resend) return { ok: false, error: "RESEND_API_KEY nie je nastavený." };

  const groups = new Map<
    string,
    { ids: string[]; amount: number; issued_date: string; due_date: string | null; pdf_path: string | null; orderLabels: string[] }
  >();
  for (const r of rows) {
    // @ts-expect-error supabase join shape
    const orderLabel = `${r.orders?.order_number ?? "—"} · ${r.orders?.customer_name ?? "—"}`;
    const existing = groups.get(r.invoice_number);
    if (existing) {
      existing.ids.push(r.id);
      existing.amount += r.amount;
      existing.orderLabels.push(orderLabel);
    } else {
      groups.set(r.invoice_number, {
        ids: [r.id],
        amount: r.amount,
        issued_date: r.issued_date,
        due_date: r.due_date,
        pdf_path: r.pdf_path,
        orderLabels: [orderLabel],
      });
    }
  }

  const admin = createAdminClient();
  const attachments: { filename: string; content: Buffer }[] = [];
  const summaryLines: string[] = [];
  const allIds: string[] = [];
  const skipped: string[] = [];

  for (const [invoiceNumber, g] of groups) {
    if (!g.pdf_path) {
      skipped.push(invoiceNumber);
      continue;
    }
    const { data: fileData, error: downloadError } = await admin.storage.from("invoice-pdfs").download(g.pdf_path);
    if (downloadError || !fileData) {
      skipped.push(invoiceNumber);
      continue;
    }
    attachments.push({
      filename: `Faktura_${invoiceNumber}.pdf`,
      content: Buffer.from(await fileData.arrayBuffer()),
    });
    summaryLines.push(
      `Faktúra ${invoiceNumber} — ${g.orderLabels.join(", ")} — ${formatThousands(g.amount)} € — splatnosť ${g.due_date ?? "—"}`
    );
    allIds.push(...g.ids);
  }

  if (!attachments.length) {
    return { ok: false, error: "Žiadna z vybraných faktúr nemá archivované PDF." };
  }

  const extraRecipient = await getInvoiceExtraRecipient();

  const { error: sendError } = await resend.emails.send({
    from: RESEND_FROM_EMAIL,
    to: peter.email,
    ...(extraRecipient && extraRecipient.toLowerCase() !== peter.email.toLowerCase()
      ? { cc: extraRecipient }
      : {}),
    subject: attachments.length === 1 ? `Faktúra ${[...groups.keys()][0]}` : `Faktúry (${attachments.length})`,
    text: [
      "Dobrý deň,",
      "",
      "posielam faktúry:",
      "",
      ...summaryLines,
      skipped.length ? "" : null,
      skipped.length ? `Nepodarilo sa pripojiť PDF pre: ${skipped.join(", ")}` : null,
      "",
      "S pozdravom,",
      requester.full_name,
    ]
      .filter((l) => l !== null)
      .join("\n"),
    attachments,
  });

  if (sendError) return { ok: false, error: sendError.message };

  await supabase.from("invoices").update({ sent: true }).in("id", allIds);
  revalidatePath("/admin/orders");
  revalidatePath("/admin/orders/invoices");
  return { ok: true, sent: attachments.length };
}

/**
 * Pošle faktúru na email prihláseného admina namiesto Petra — na overenie, že Resend/PDF
 * príloha funguje, bez toho, aby to ovplyvnilo "odoslané" stav faktúry alebo išlo reálne Petrovi.
 */
export async function sendTestInvoiceEmail(
  invoiceNumber: string
): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  const requester = await getProfile();
  if (requester?.role !== "admin") return { ok: false, error: "Nemáš oprávnenie." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { ok: false, error: "Nepodarilo sa zistiť tvoj email." };

  const { data: rows } = await supabase
    .from("invoices")
    .select("id, amount, pdf_path, orders(order_number, customer_name)")
    .eq("invoice_number", invoiceNumber);

  if (!rows?.length) return { ok: false, error: "Faktúra sa nenašla." };

  const pdfPath = rows[0].pdf_path;
  if (!pdfPath) return { ok: false, error: "K tejto faktúre nie je archivované PDF." };

  const resend = getResendClient();
  if (!resend) return { ok: false, error: "RESEND_API_KEY nie je nastavený." };

  const admin = createAdminClient();
  const { data: fileData, error: downloadError } = await admin.storage.from("invoice-pdfs").download(pdfPath);
  if (downloadError || !fileData) return { ok: false, error: "PDF sa nepodarilo stiahnuť zo storage." };

  const buffer = Buffer.from(await fileData.arrayBuffer());
  const totalAmount = rows.reduce((s, r) => s + r.amount, 0);
  const orderLabels = rows.map(
    // @ts-expect-error supabase join shape
    (r) => `${r.orders?.order_number ?? "—"} · ${r.orders?.customer_name ?? "—"}`
  );

  const { error: sendError } = await resend.emails.send({
    from: RESEND_FROM_EMAIL,
    to: user.email,
    subject: `[TEST] Faktúra ${invoiceNumber}`,
    text: [
      "Toto je testovací email — neposlané Petrovi, len na overenie odosielania.",
      "",
      `Faktúra č. ${invoiceNumber}`,
      `Objednávka: ${orderLabels.join(", ")}`,
      `Suma: ${formatThousands(totalAmount)} €`,
    ].join("\n"),
    attachments: [{ filename: `Faktura_${invoiceNumber}.pdf`, content: buffer }],
  });

  if (sendError) return { ok: false, error: sendError.message };
  return { ok: true, email: user.email };
}

export async function markPeterInvoiceIssued(orderId: string, date: string) {
  const requester = await getProfile();
  if (requester?.role !== "admin") return;

  const supabase = await createClient();
  await supabase
    .from("orders")
    .update({ peter_invoice_issued: true, peter_invoice_date: date })
    .eq("id", orderId);

  revalidatePath("/admin/orders");
}

export async function unmarkPeterInvoiceIssued(orderId: string) {
  const requester = await getProfile();
  if (requester?.role !== "admin") return;

  const supabase = await createClient();
  await supabase
    .from("orders")
    .update({ peter_invoice_issued: false, peter_invoice_date: null })
    .eq("id", orderId);

  revalidatePath("/admin/orders");
}

export async function updateInvoice(id: string, formData: FormData) {
  const requester = await getProfile();
  if (requester?.role !== "admin") return;

  const supabase = await createClient();
  await supabase
    .from("invoices")
    .update({
      invoice_number: formData.get("invoice_number"),
      amount: formData.get("amount"),
      issued_date: formData.get("issued_date"),
      due_date: formData.get("due_date") || null,
    })
    .eq("id", id);

  revalidatePath("/admin/orders");
  revalidatePath("/admin/orders/invoices");
}

export async function deleteInvoiceGroup(ids: string[]) {
  const requester = await getProfile();
  if (requester?.role !== "admin") return;
  if (!ids.length) return;

  const supabase = await createClient();
  await supabase.from("invoices").delete().in("id", ids);

  revalidatePath("/admin/orders");
  revalidatePath("/admin/orders/invoices");
}

/** Podpísaná URL na PDF faktúry na zobrazenie v okne (bez `download`, aby sa dalo vložiť do iframe). */
export async function getInvoicePdfPreviewUrl(
  invoiceId: string
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const requester = await getProfile();
  if (requester?.role !== "admin") return { ok: false, error: "Nemáš oprávnenie." };

  const supabase = await createClient();
  const { data: invoice } = await supabase.from("invoices").select("pdf_path").eq("id", invoiceId).single();
  if (!invoice?.pdf_path) return { ok: false, error: "K tejto faktúre nie je nahraté PDF." };

  const admin = createAdminClient();
  const { data, error } = await admin.storage.from("invoice-pdfs").createSignedUrl(invoice.pdf_path, 600);
  if (error || !data?.signedUrl) return { ok: false, error: "PDF sa nepodarilo načítať." };

  return { ok: true, url: data.signedUrl };
}

export async function reorderOrders(orderIds: string[]) {
  const requester = await getProfile();
  if (requester?.role !== "admin") return;
  if (!orderIds.length) return;

  const supabase = await createClient();
  await Promise.all(
    orderIds.map((id, index) => supabase.from("orders").update({ sort_order: index + 1 }).eq("id", id))
  );

  revalidatePath("/admin/orders");
}

export async function deleteOrder(orderId: string) {
  const requester = await getProfile();
  if (requester?.role !== "admin") return;

  const supabase = await createClient();
  await supabase.from("orders").delete().eq("id", orderId);

  revalidatePath("/admin/orders");
}

export async function updateOrder(orderId: string, formData: FormData) {
  const requester = await getProfile();
  if (requester?.role !== "admin") return;

  const supabase = await createClient();

  const siteId = await resolveSiteId(supabase, formData);

  const orderDate = String(formData.get("order_date") ?? "");
  const displayMonth = String(formData.get("display_month") ?? "") || orderDate.slice(0, 7);

  await supabase
    .from("orders")
    .update({
      order_number: formData.get("order_number") || null,
      customer_name: formData.get("customer_name") || null,
      site_id: siteId || null,
      work_type: formData.get("work_type") || null,
      order_date: orderDate,
      display_month: displayMonth,
      start_date: formData.get("start_date") || null,
      handover_date: formData.get("handover_date") || null,
      price: formData.get("price") || null,
      contribution_amount: formData.get("contribution_amount") || null,
      hours: formData.get("hours") || null,
      hourly_rate: formData.get("hourly_rate") || null,
      full_invoice: formData.get("full_invoice") === "true",
      description: formData.get("description") || null,
      note: formData.get("note") || null,
    })
    .eq("id", orderId);

  const pdf = formData.get("pdf");
  if (pdf instanceof File && pdf.size > 0) {
    await uploadOrderPdf(orderId, pdf);
  }

  revalidatePath("/admin/orders");
}
