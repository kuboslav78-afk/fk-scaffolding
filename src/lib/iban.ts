export function normalizeIban(raw: string) {
  return raw.replace(/\s+/g, "").toUpperCase();
}

/** Kontrola tvaru a kontrolného súčtu (mod 97), zachytí preklepy v čísle účtu. */
export function isValidIban(raw: string) {
  const iban = normalizeIban(raw);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  if ((iban.startsWith("SK") || iban.startsWith("CZ")) && iban.length !== 24) return false;

  let remainder = 0;
  for (const char of iban.slice(4) + iban.slice(0, 4)) {
    const value = parseInt(char, 36);
    remainder = (remainder * (value > 9 ? 100 : 10) + value) % 97;
  }
  return remainder === 1;
}

export function formatIban(iban: string) {
  return iban.replace(/(.{4})/g, "$1 ").trim();
}
