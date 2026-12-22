import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProfile } from "@/lib/get-profile";
import { todayISO } from "@/lib/dates";
import { DocumentForm } from "@/components/document-form";
import { DocumentList } from "@/components/document-list";
import type { DocType } from "@/lib/documents";

export default async function DocumentsPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  const isAdmin = profile.role === "admin";

  const supabase = await createClient();
  let query = supabase
    .from("employee_documents")
    .select("id, doc_type, note, valid_until, file_path, profiles!employee_id(full_name)")
    .order("valid_until", { ascending: true, nullsFirst: false });
  // RLS to stráži aj sama; filter je tu, aby bol zámer jasný
  if (!isAdmin) query = query.eq("employee_id", profile.id);

  const [{ data: documents, error }, { data: employees }] = await Promise.all([
    query,
    isAdmin
      ? supabase.from("profiles").select("id, full_name").order("full_name")
      : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
  ]);

  // odkazy vytvárame len pre riadky, ktoré používateľovi pustila RLS
  const paths = (documents ?? []).flatMap((d) => (d.file_path ? [d.file_path] : []));
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data } = await createAdminClient().storage.from("employee-docs").createSignedUrls(paths, 600);
    data?.forEach((u) => u.path && u.signedUrl && urls.set(u.path, u.signedUrl));
  }

  const rows = (documents ?? []).map((d) => ({
    id: d.id,
    // @ts-expect-error supabase join shape
    employeeName: (d.profiles?.full_name ?? "—") as string,
    docType: d.doc_type as DocType,
    note: d.note,
    validUntil: d.valid_until,
    fileUrl: d.file_path ? (urls.get(d.file_path) ?? null) : null,
  }));

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 md:px-8 md:py-8">
      <h1 className="text-2xl font-semibold text-ink-900">{isAdmin ? "Doklady" : "Moje doklady"}</h1>

      {error && <p className="text-sm text-red-400">Doklady sa nepodarilo načítať.</p>}

      {isAdmin && (
        <section className="card p-5">
          <h2 className="mb-4 font-semibold text-ink-900">Nový doklad</h2>
          <DocumentForm employees={employees ?? []} />
        </section>
      )}

      {!error && (
        <section className="card p-5">
          <DocumentList rows={rows} today={todayISO()} isAdmin={isAdmin} />
        </section>
      )}
    </div>
  );
}
