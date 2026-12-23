const euro = new Intl.NumberFormat("sk-SK", { style: "currency", currency: "EUR" });

export function formatMoney(value: number) {
  return euro.format(value);
}
