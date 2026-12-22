"use client";

import { useTransition } from "react";
import { deleteDocument } from "@/app/(app)/doklady/actions";

export function DeleteDocumentButton({ id }: { id: string }) {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    if (!confirm("Naozaj zmazať tento doklad aj so skenom?")) return;
    startTransition(async () => {
      const result = await deleteDocument(id);
      if (result.error) alert(result.error);
    });
  }

  return (
    <button type="button" onClick={handleClick} disabled={isPending} className="btn-danger btn-sm">
      {isPending ? "Mažem…" : "Odstrániť"}
    </button>
  );
}
