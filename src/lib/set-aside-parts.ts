import type { Kind } from "./categories";

/** One set-aside's part of a payment, as it is stored in transactions.set_aside_parts. */
export type FundPart = { id: string; paisa: number };

export type Funds = { setAsideId: string | null; parts: FundPart[] | null };

/**
 * Works out which set-asides a payment comes out of. Only expenses can. A payment from one set-aside for its whole
 * amount is kept the way it always was (set_aside_id); a payment divided across set-asides, or only partly paid from
 * one, keeps its parts instead. The parts can't add up to more than the payment: the rest is regular spending.
 */
export function resolveFunds(
  kind: Kind,
  amountPaisa: number,
  setAsideId: string | null | undefined,
  parts: { setAsideId: string; amount: number }[] | null | undefined,
): Funds | { error: string } {
  if (kind !== "expense") return { setAsideId: null, parts: null };
  if (!parts || parts.length === 0) return { setAsideId: setAsideId ?? null, parts: null };
  const ids = new Set(parts.map((p) => p.setAsideId));
  if (ids.size !== parts.length) return { error: "Pick each set-aside only once" };
  if (parts.some((p) => !(p.amount > 0))) return { error: "Enter how much came out of each set-aside" };
  const sum = parts.reduce((a, p) => a + p.amount, 0);
  if (sum > amountPaisa) return { error: "The set-aside parts add up to more than the payment" };
  if (parts.length === 1 && sum === amountPaisa) return { setAsideId: parts[0].setAsideId, parts: null };
  return { setAsideId: null, parts: parts.map((p) => ({ id: p.setAsideId, paisa: p.amount })) };
}
