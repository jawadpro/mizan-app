import { describe, expect, it } from "vitest";
import { resolveFunds } from "../src/lib/set-aside-parts";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("resolveFunds", () => {
  it("keeps a payment from one set-aside the way it always was", () => {
    expect(resolveFunds("expense", 1_000_000, A, undefined)).toEqual({ setAsideId: A, parts: null });
    expect(resolveFunds("expense", 1_000_000, null, null)).toEqual({ setAsideId: null, parts: null });
    expect(resolveFunds("expense", 1_000_000, A, [])).toEqual({ setAsideId: A, parts: null });
  });

  it("divides one payment between set-asides", () => {
    expect(resolveFunds("expense", 1_000_000, null, [{ setAsideId: A, amount: 600_000 }, { setAsideId: B, amount: 400_000 }])).toEqual({
      setAsideId: null,
      parts: [{ id: A, paisa: 600_000 }, { id: B, paisa: 400_000 }],
    });
  });

  it("lets the parts leave some of the payment as regular spending", () => {
    expect(resolveFunds("expense", 1_000_000, null, [{ setAsideId: A, amount: 300_000 }])).toEqual({ setAsideId: null, parts: [{ id: A, paisa: 300_000 }] });
  });

  it("stores one part for the whole amount as a plain set-aside payment", () => {
    expect(resolveFunds("expense", 1_000_000, B, [{ setAsideId: A, amount: 1_000_000 }])).toEqual({ setAsideId: A, parts: null });
  });

  it("refuses parts that add up to more than the payment, or the same set-aside twice", () => {
    expect(resolveFunds("expense", 1_000_000, null, [{ setAsideId: A, amount: 600_000 }, { setAsideId: B, amount: 500_000 }])).toHaveProperty("error");
    expect(resolveFunds("expense", 1_000_000, null, [{ setAsideId: A, amount: 100 }, { setAsideId: A, amount: 100 }])).toHaveProperty("error");
    expect(resolveFunds("expense", 1_000_000, null, [{ setAsideId: A, amount: 0 }])).toHaveProperty("error");
  });

  it("never takes money in out of a set-aside", () => {
    expect(resolveFunds("income", 1_000_000, A, [{ setAsideId: A, amount: 100 }, { setAsideId: B, amount: 100 }])).toEqual({ setAsideId: null, parts: null });
  });
});
