"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProfile } from "@/lib/get-profile";
import { DOC_TYPES, MAX_FILE_BYTES } from "@/lib/documents";

export type DocFormState = { error?: string; ok?: boolean };

const ALLOWED = ["application/pdf", "image/jpeg", "image/png"];

export async function addDocument(_prev: DocFormState, formData: FormData): Promise<DocFormState> {
  const requester = await getProfile();
  if (requester?.role !== "admin") return { error: "Nemáš oprávnenie." };

  const employeeId = String(formData.get("employee_id") ?? "");
  const docType = String(formData.get("doc_type") ?? "");
  if (!employeeId || !(docType in DOC_TYPES)) return { error: "Vyber pracovníka a typ dokladu." };

  const file = formData.get("file");
  let filePath: string | null = null;

  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_FILE_BYTES) return { error: "Súbor je väčší ako 4 MB." };
    if (!ALLOWED.includes(file.type)) return { error: "Povolené sú len PDF, JPG a PNG." };

    const safeName = file.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9._-]/g, "_");
    filePath = `${employeeId}/${crypto.randomUUID()}-${safeName}`;

    const { error } = await createAdminClient()
      .storage.from("employee-docs")
      .upload(filePath, file, { contentType: file.type });
    if (error) {
      console.error("document upload failed:", error);
      return { error: "Súbor sa nepodarilo nahrať." };
    }
  }

  const supabase = await createClient();
  const { error } = await supabase.from("employee_documents").insert({
    employee_id: employeeId,
    doc_type: docType,
    valid_until: formData.get("valid_until") || null,
    note: String(formData.get("note") ?? "").trim() || null,
    file_path: filePath,
    created_by: requester.id,
  });

  if (error) {
    console.error("document insert failed:", error);
    if (filePath) await createAdminClient().storage.from("employee-docs").remove([filePath]);
    return { error: "Doklad sa nepodarilo uložiť." };
  }

  revalidatePath("/doklady");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteDocument(id: string): Promise<DocFormState> {
  const requester = await getProfile();
  if (requester?.role !== "admin") return { error: "Nemáš oprávnenie." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("employee_documents")
    .delete()
    .eq("id", id)
    .select("file_path")
    .single();
  if (error) return { error: "Zmazanie zlyhalo." };

  if (data.file_path) await createAdminClient().storage.from("employee-docs").remove([data.file_path]);

  revalidatePath("/doklady");
  revalidatePath("/dashboard");
  return { ok: true };
}
