/** The cards on the Overview page, in their default order. The owner can drag them into any order. */
export const DASHBOARD_WIDGETS = ["balance", "recent", "monthly", "savings", "period", "trend", "balance-chart", "categories", "recipients"] as const;
export type WidgetId = (typeof DASHBOARD_WIDGETS)[number];

export const WIDGET_LABEL: Record<WidgetId, string> = {
  balance: "Balance",
  recent: "Recent transactions",
  monthly: "Monthly payments",
  savings: "Savings",
  period: "This period",
  trend: "Trend chart",
  "balance-chart": "Balance over time",
  categories: "Where money went",
  recipients: "Top recipients",
};

/** Cards that take a whole row; the rest share a row two at a time on wide screens. */
export const FULL_WIDTH: ReadonlySet<WidgetId> = new Set<WidgetId>(["monthly", "savings", "period"]);

const KNOWN = new Set<string>(DASHBOARD_WIDGETS);

/**
 * The order to show the cards in: the saved order first, then any card the saved order doesn't
 * mention (one added in a later version) placed after the card it follows by default.
 * Unknown and repeated ids are dropped, so an old or damaged setting never hides a card.
 */
export function arrangeWidgets(saved: readonly string[] | null | undefined): WidgetId[] {
  const out: WidgetId[] = [];
  for (const id of saved ?? []) if (KNOWN.has(id) && !out.includes(id as WidgetId)) out.push(id as WidgetId);
  DASHBOARD_WIDGETS.forEach((id, i) => {
    if (out.includes(id)) return;
    // Put it right after the nearest card that comes before it by default, or first if there is none.
    let at = 0;
    for (let j = i - 1; j >= 0; j--) {
      const k = out.indexOf(DASHBOARD_WIDGETS[j]);
      if (k >= 0) { at = k + 1; break; }
    }
    out.splice(at, 0, id);
  });
  return out;
}

/** Moves one card to another card's place, shifting the cards in between. */
export function moveWidget<T>(order: readonly T[], id: T, to: number): T[] {
  const from = order.indexOf(id);
  if (from < 0) return [...order];
  const next = order.filter((x) => x !== id);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, id);
  return next;
}

export function isDefaultOrder(order: readonly string[]) {
  return order.length === DASHBOARD_WIDGETS.length && order.every((id, i) => id === DASHBOARD_WIDGETS[i]);
}
