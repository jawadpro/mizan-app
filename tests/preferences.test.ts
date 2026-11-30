import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, normalizePrefs, prefsPatch } from "@/lib/preferences";
import { buildInsights } from "@/lib/insights";

describe("settings", () => {
  it("fills in defaults and keeps good values when one is bad", () => {
    expect(normalizePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(normalizePrefs({ spendingCheck: false, limitWarnPercent: 55, nonsense: 1, dua: true })).toEqual({ ...DEFAULT_PREFS, spendingCheck: false });
  });
  it("rejects unknown keys and wrong types on save", () => {
    expect(prefsPatch.safeParse({ spendingCheck: "no" }).success).toBe(false);
    expect(prefsPatch.safeParse({ other: true }).success).toBe(false);
    expect(prefsPatch.safeParse({ limitWarnPercent: 90 }).success).toBe(true);
    expect(prefsPatch.safeParse({ currency: "USD" }).success).toBe(true);
    expect(prefsPatch.safeParse({ currency: "usd" }).success).toBe(false);
    expect(normalizePrefs({ currency: "ZZZ" }).currency).toBe("PKR");
  });
  it("uses the chosen warning level for limits", () => {
    const input = { today: "2026-11-05", monthByCategory: { Groceries: 750_000 }, baselineSameDays: {}, baselineFull: {}, baselineMonths: 0, last30Expense: 0, freeToSpend: null, limits: [{ category: "Groceries", limit: 1_000_000 }], overspentFunds: [] };
    expect(buildInsights(input).tips).toEqual([]);
    expect(buildInsights({ ...input, warnAt: 0.7 }).tips[0].id).toBe("limit-near:Groceries");
  });
});

describe("per-bank savings targets", () => {
  it("keeps valid targets and drops bad ones without touching other settings", async () => {
    const { normalizePrefs } = await import("@/lib/preferences");
    const ok = normalizePrefs({ savingsTargets: { "11111111-2222-4333-8444-555555555555": 2500000, none: 100000 }, savingsTarget: 5 });
    expect(ok.savingsTargets).toEqual({ "11111111-2222-4333-8444-555555555555": 2500000, none: 100000 });
    expect(ok.savingsTarget).toBe(5);
    expect(normalizePrefs({ savingsTargets: { "not a bank": 5 } }).savingsTargets).toEqual({});
    expect(normalizePrefs({}).savingsTargets).toEqual({});
  });
});

describe("dashboard card order", () => {
  it("keeps a saved order and fills in cards it doesn't mention", async () => {
    const { arrangeWidgets, DASHBOARD_WIDGETS } = await import("@/lib/dashboard-layout");
    expect(arrangeWidgets([])).toEqual([...DASHBOARD_WIDGETS]);
    expect(arrangeWidgets(null)).toEqual([...DASHBOARD_WIDGETS]);
    const full = ["recipients", "trend", "balance", "recent", "monthly", "savings", "period", "balance-chart", "categories"];
    expect(arrangeWidgets(full)).toEqual(full);
    // A card added later lands after the card it follows by default; junk and repeats are dropped.
    expect(arrangeWidgets(["recipients", "bogus", "monthly", "trend", "balance", "recent", "period", "balance-chart", "categories", "trend"]))
      .toEqual(["recipients", "monthly", "savings", "trend", "balance", "recent", "period", "balance-chart", "categories"]);
    expect(arrangeWidgets(["recipients", "recent"])).toEqual(["balance", "recipients", "recent", "monthly", "savings", "period", "trend", "balance-chart", "categories"]);
  });
  it("moves a card to another card's place", async () => {
    const { moveWidget } = await import("@/lib/dashboard-layout");
    expect(moveWidget(["a", "b", "c", "d"], "a", 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveWidget(["a", "b", "c", "d"], "d", 1)).toEqual(["a", "d", "b", "c"]);
    expect(moveWidget(["a", "b"], "z", 0)).toEqual(["a", "b"]);
  });
  it("saves only known cards, each once", () => {
    expect(prefsPatch.safeParse({ dashboardOrder: ["trend", "balance"] }).success).toBe(true);
    expect(prefsPatch.safeParse({ dashboardOrder: ["trend", "trend"] }).success).toBe(false);
    expect(prefsPatch.safeParse({ dashboardOrder: ["nope"] }).success).toBe(false);
    expect(normalizePrefs({ dashboardOrder: ["trend", "x"] }).dashboardOrder).toEqual([]);
    expect(normalizePrefs({ dashboardOrder: ["trend"] }).dashboardOrder).toEqual(["trend"]);
  });
});
