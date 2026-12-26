import type { Kind } from "@/lib/categories";

export type Tx = {
  id: string;
  kind: Kind;
  amount_paisa: number;
  occurred_at: string;
  category: string;
  counterparty: string | null;
  note: string | null;
  source: "manual" | "sms" | "demo";
  account_hint: string | null;
  bank_ref: string | null;
  set_aside_id: string | null;
  /** A payment divided between set-asides: how much came out of each. */
  set_aside_parts?: { id: string; paisa: number }[] | null;
  bank_id: string | null;
  parent_id: string | null;
  /** Bank charges and tax already added on this transfer (from the list), or null when there are none. */
  charge_fee_paisa?: number | null;
  charge_tax_paisa?: number | null;
  /** On a payment that was split: how many shares, how many are still owed, and their total. */
  split?: { n: number; open: number; total: number } | null;
  /** On incoming money: the person whose share it paid back. */
  repays?: string | null;
};

export type Analytics = {
  from: string;
  to: string;
  granularity: "day" | "month" | "year";
  totals: Record<Kind, { total: number; n: number }>;
  net: number;
  avgDailyExpense: number;
  series: { bucket: string; expense: number; income: number; remittance: number }[];
  categories: { category: string; total: number; n: number }[];
  topRecipients: { counterparty: string; total: number; n: number }[];
  pendingReview: number;
  /** The same number of days just before this period, for the comparison badges. */
  previous: { from: string; to: string; totals: Record<Kind, { total: number; n: number }>; net: number; avgDailyExpense: number };
  /** Bank balance at the end of each bucket; null until a balance has been set (and always in the demo). */
  balanceSeries: { bucket: string; balance: number }[] | null;
};

export type Recipient = { counterparty: string; sent: number; received: number; n: number; last_at: string; first_at: string };

export type ReviewItem = {
  id: string;
  reason: string;
  redacted_text: string | null;
  sender: string | null;
  received_at: string;
  kind: Kind | null;
  amount_paisa: number | null;
  occurred_at: string | null;
  counterparty: string | null;
  category: string | null;
  account_hint: string | null;
  bank_ref: string | null;
  bank_id: string | null;
};

export type SetAside = {
  id: string;
  name: string;
  percent_bp: number;
  applies_to: "remittance" | "income" | "incoming";
  starts_on: string;
  ended_on: string | null;
  purpose: "giving" | "saving";
  /** The bank whose incoming money fills it; null for all banks. */
  bank_id: string | null;
  forgiven: number;
  allocated: number;
  sources: number;
  used: number;
  remaining: number;
};

export type BalanceRow = { anchor: number; as_of: string; delta: number; n: number; balance: number };
export type BalanceSummary = {
  /** Every account together, or the one asked for with ?bank=. */
  balance: BalanceRow | null;
  accounts: (BalanceRow & { bank_id: string })[];
  setAside: number;
  freeToSpend: number | null;
};
