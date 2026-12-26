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

/**
 * Divides a payment between set-asides by what is left in each: a set-aside with twice the balance pays twice as
 * much. Shares are whole rupees where possible, with any paisa on the biggest one, and never more than a set-aside
 * holds. When the payment is more than they hold together, each gives all it has and the rest is regular spending.
 * Returns null when none of them has anything left.
 */
export function divideByBalance(totalPaisa: number, remainingPaisa: number[]): number[] | null {
  const avail = remainingPaisa.map((r) => Math.max(0, Math.floor(r)));
  const sum = avail.reduce((a, v) => a + v, 0);
  if (sum <= 0 || totalPaisa <= 0) return null;
  if (totalPaisa >= sum) return avail;
  const rupees = Math.floor(totalPaisa / 100);
  const exact = avail.map((v) => (rupees * v) / sum);
  const shares = exact.map(Math.floor);
  // Largest remainder: hand out the rupees lost to rounding down, biggest fraction first.
  let left = rupees - shares.reduce((a, v) => a + v, 0);
  const order = exact.map((e, i) => [e - Math.floor(e), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    shares[i]++;
    left--;
  }
  const paisa = shares.map((s) => s * 100);
  const biggest = paisa.indexOf(Math.max(...paisa));
  paisa[biggest] += totalPaisa - rupees * 100;
  // Rounding can push a share a little past what its set-aside holds; move that bit to another that has room.
  for (let i = 0; i < paisa.length; i++) {
    const over = paisa[i] - avail[i];
    if (over <= 0) continue;
    paisa[i] = avail[i];
    let rest = over;
    for (let j = 0; j < paisa.length && rest > 0; j++) {
      const room = avail[j] - paisa[j];
      if (room <= 0) continue;
      const add = Math.min(room, rest);
      paisa[j] += add;
      rest -= add;
    }
  }
  return paisa;
}
