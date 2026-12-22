export const DOC_TYPES = {
  leseni: "Lešenársky preukaz",
  lekarska: "Lekárska prehliadka",
  bozp: "Školenie BOZP",
  a1: "A1 (práca v zahraničí)",
  ine: "Iný doklad",
} as const;

export type DocType = keyof typeof DOC_TYPES;

/** Koľko dní pred koncom platnosti začneme upozorňovať. */
export const WARN_DAYS = 60;

export const MAX_FILE_BYTES = 4 * 1024 * 1024;

export type DocStatus = "expired" | "soon" | "ok" | "unlimited";

/** Obe hodnoty sú ISO dátumy (YYYY-MM-DD). Doklad platí ešte v deň `validUntil`. */
export function docStatus(validUntil: string | null, today: string): DocStatus {
  if (!validUntil) return "unlimited";
  if (validUntil < today) return "expired";
  const limit = new Date(`${today}T00:00:00Z`);
  limit.setUTCDate(limit.getUTCDate() + WARN_DAYS);
  return validUntil <= limit.toISOString().slice(0, 10) ? "soon" : "ok";
}
