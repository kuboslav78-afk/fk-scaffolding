import "server-only";
import QRCode from "qrcode";
import { CurrencyCode, PaymentOptions, encode } from "bysquare/pay";

/** Reťazec PAY by square (slovenský štandard, čítajú ho bankové appky). */
export function payBySquare(input: {
  iban: string;
  amountCents: number;
  variableSymbol: string;
  name: string;
  note: string;
}) {
  return encode({
    payments: [
      {
        type: PaymentOptions.PaymentOrder,
        amount: input.amountCents / 100,
        currencyCode: CurrencyCode.EUR,
        variableSymbol: input.variableSymbol,
        paymentNote: input.note.slice(0, 140),
        beneficiary: { name: input.name },
        bankAccounts: [{ iban: input.iban }],
      },
    ],
  });
}

/** QR ako PNG data URL; pri chybe null, platobné údaje sa zobrazia aj bez neho. */
export async function paymentQrDataUrl(input: Parameters<typeof payBySquare>[0]): Promise<string | null> {
  try {
    return await QRCode.toDataURL(payBySquare(input), { errorCorrectionLevel: "M", margin: 2, width: 320 });
  } catch (err) {
    console.error("payment QR failed:", err instanceof Error ? err.message : err);
    return null;
  }
}
