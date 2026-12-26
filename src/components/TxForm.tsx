"use client";
import { useEffect, useRef, useState } from "react";
import { CATEGORIES, KIND_LABEL, KINDS, type Kind } from "@/lib/categories";
import { formatPaisa, getDisplayCurrency, paisaToDecimal, parseAmountToPaisa } from "@/lib/money";
import { dateToPktLocal } from "@/lib/time";
import { ApiError } from "./api";
import { useData } from "./useData";
import type { SetAside } from "./types";
import { bankLabel, useBanks } from "./useBanks";
import CloseButton from "./CloseButton";
import "@/app/fund-parts.css";
import { divideByBalance } from "@/lib/set-aside-parts";

/** One set-aside's part of a payment divided across several, as typed in the form. */
export type FundPartDraft = { setAsideId: string; amount: string };
const SEVERAL = "__several";

export type TxDraft = { kind: Kind; amount: string; occurredAt: string; category: string; counterparty: string; note: string; setAsideId: string | null; setAsideParts: FundPartDraft[] | null; bankId: string | null };

export function draftFrom(t?: Partial<{ kind: Kind | null; amount_paisa: number | null; occurred_at: string | null; category: string | null; counterparty: string | null; note: string | null; set_aside_id: string | null; set_aside_parts: { id: string; paisa: number }[] | null; bank_id: string | null }>): TxDraft {
  const kind = t?.kind ?? "expense";
  return {
    kind,
    amount: t?.amount_paisa ? paisaToDecimal(t.amount_paisa) : "",
    occurredAt: dateToPktLocal(t?.occurred_at ?? new Date()),
    category: t?.category && CATEGORIES[kind].includes(t.category) ? t.category : t?.category ?? (kind === "expense" ? "Groceries" : kind === "income" ? "Salary" : "Family support"),
    counterparty: t?.counterparty ?? "",
    note: t?.note ?? "",
    setAsideId: t?.set_aside_id ?? null,
    setAsideParts: t?.set_aside_parts?.length ? t.set_aside_parts.map((p) => ({ setAsideId: p.id, amount: paisaToDecimal(p.paisa) })) : null,
    bankId: t?.bank_id ?? null,
  };
}

export default function TxForm({
  title, initial, submitLabel, onSubmit, onClose, onDelete, children, extra,
}: {
  title: string;
  initial: TxDraft;
  submitLabel: string;
  onSubmit: (d: TxDraft) => Promise<void>;
  onClose: () => void;
  /** When editing, shows a Delete button that asks once more before moving the transaction to the recycle bin. */
  onDelete?: () => Promise<void>;
  children?: React.ReactNode;
  /** Extra inputs shown at the end of the form; receives the server's field errors. */
  extra?: (d: TxDraft, fieldErrors: Record<string, string[]>) => React.ReactNode;
}) {
  const [d, setD] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const first = useRef<HTMLSelectElement>(null);
  const loaded = useData<{ items: SetAside[] }>("/api/set-asides").data?.items;
  // When editing, what this payment already took out of each set-aside counts as still there to divide.
  const funds = (loaded ?? []).map((f) => ({ ...f, remaining: f.remaining + takenBy(initial, f.id) }));
  const { banks, multi } = useBanks();
  // Parents pass a fresh onClose on every render (e.g. each keystroke in the charges box updates
  // their state). Read it through a ref so this effect runs once: re-running it would pull focus
  // back to the first field and close the phone keyboard mid-typing.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // With a mouse and keyboard, start on the first field. On a touch screen, focusing a select pops
    // its picker open, so focus the dialog itself instead (screen readers still land inside it).
    if (window.matchMedia("(pointer: fine)").matches) first.current?.focus();
    else dialog.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const cats = Array.from(new Set([...CATEGORIES[d.kind], ...(d.category ? [d.category] : [])]));
  const set = (k: keyof TxDraft, v: string) => setD((x) => ({ ...x, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setFields({});
    try {
      await onSubmit(d);
    } catch (ex) {
      const a = ex as ApiError;
      setErr(a.message);
      setFields(a.fields ?? {});
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!onDelete) return;
    setBusy(true);
    setErr(null);
    try {
      await onDelete();
    } catch (ex) {
      setErr((ex as Error).message);
      setConfirmDelete(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="txform-title" ref={dialog} tabIndex={-1}>
        <div className="modal-head">
          <h2 id="txform-title">{title}</h2>
          <CloseButton onClick={onClose} />
        </div>
        {children}
        <form onSubmit={submit} noValidate>
          <div className="form-grid">
            <label className="field">Type
              <select ref={first} value={d.kind} onChange={(e) => { const k = e.target.value as Kind; setD((x) => ({ ...x, kind: k, category: CATEGORIES[k].includes(x.category) ? x.category : CATEGORIES[k][0] })); }}>
                {KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
              </select>
            </label>
            <label className="field">Amount ({getDisplayCurrency()})
              <input inputMode="decimal" placeholder="e.g. 2,450.00" value={d.amount} onChange={(e) => set("amount", e.target.value)} required aria-invalid={!!fields.amount} />
              {fields.amount && <span className="err">{fields.amount[0]}</span>}
            </label>
            <label className="field">Date & time (PKT)
              <input type="datetime-local" value={d.occurredAt} onChange={(e) => set("occurredAt", e.target.value)} required aria-invalid={!!fields.occurredAt} />
              {fields.occurredAt && <span className="err">{fields.occurredAt[0]}</span>}
            </label>
            <label className="field">Category
              <select value={d.category} onChange={(e) => set("category", e.target.value)}>
                {cats.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className="field full">{d.kind === "expense" ? "Paid to (recipient or merchant)" : "Received from"}
              <input maxLength={120} placeholder={d.kind === "expense" ? "e.g. Ammi, K-Electric, Imtiaz" : "e.g. Employer, Bhai"} value={d.counterparty} onChange={(e) => set("counterparty", e.target.value)} />
            </label>
            {multi && (
              <label className="field full">Bank
                <select value={d.bankId ?? ""} onChange={(e) => setD((x) => ({ ...x, bankId: e.target.value || null }))}>
                  <option value="">No bank (cash or other)</option>
                  {banks.map((b) => <option key={b.id} value={b.id}>{bankLabel(b)}</option>)}
                </select>
              </label>
            )}
            {d.kind === "expense" && funds.length > 0 && (
              <label className="field full">Paid from a set-aside?
                <select
                  value={d.setAsideParts ? SEVERAL : d.setAsideId ?? ""}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v !== SEVERAL) return setD((x) => ({ ...x, setAsideId: v || null, setAsideParts: null }));
                    // Start with two set-asides: the one picked already (if any) and the next one with money left,
                    // divided by what is left in each when the amount is typed in.
                    setD((x) => {
                      const first = x.setAsideId && funds.some((f) => f.id === x.setAsideId) ? x.setAsideId : (funds.find((f) => f.remaining > 0) ?? funds[0]).id;
                      const second = (funds.find((f) => f.id !== first && f.remaining > 0) ?? funds.find((f) => f.id !== first)!).id;
                      const parts = [{ setAsideId: first, amount: "" }, { setAsideId: second, amount: "" }];
                      return { ...x, setAsideId: null, setAsideParts: byBalance(parts, parseAmountToPaisa(x.amount), funds) ?? parts };
                    });
                  }}
                >
                  <option value="">No, regular spending</option>
                  {funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  {(funds.length > 1 || d.setAsideParts) && <option value={SEVERAL}>Divide it between set-asides…</option>}
                </select>
                {fields.setAsideId && <span className="err">{fields.setAsideId[0]}</span>}
              </label>
            )}
            {d.kind === "expense" && d.setAsideParts && (
              <FundParts parts={d.setAsideParts} total={parseAmountToPaisa(d.amount)} funds={funds} error={fields.setAsideParts?.[0]}
                onChange={(parts) => setD((x) => ({ ...x, setAsideParts: parts.length ? parts : null }))} />
            )}
            <label className="field full">Note
              <textarea rows={2} maxLength={500} value={d.note} onChange={(e) => set("note", e.target.value)} />
            </label>
            {extra?.(d, fields)}
          </div>
          {err && <div className="alert error" style={{ marginTop: 14 }} role="alert">{err}</div>}
          {confirmDelete ? (
            <div className="delete-confirm" role="alert">
              <p>Delete this {d.kind === "expense" ? "expense" : "transaction"}? It leaves your totals and goes to the recycle bin (Settings → Recycle bin), where you can restore it for 30 days.</p>
              <div className="modal-foot">
                <button type="button" className="btn" onClick={() => setConfirmDelete(false)} disabled={busy} autoFocus>Keep it</button>
                <button type="button" className="btn danger-solid" onClick={remove} disabled={busy}>{busy ? "Deleting…" : "Yes, delete"}</button>
              </div>
            </div>
          ) : (
            <div className={`modal-foot${onDelete ? " with-delete" : ""}`}>
              {onDelete && <button type="button" className="btn danger" onClick={() => setConfirmDelete(true)} disabled={busy}>Delete</button>}
              <button type="button" className="btn" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn primary" disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

/** What a saved payment took out of one set-aside. A new one has an empty amount, so it took nothing. */
function takenBy(t: TxDraft, id: string): number {
  if (t.kind !== "expense") return 0;
  if (t.setAsideParts) return parseAmountToPaisa(t.setAsideParts.find((p) => p.setAsideId === id)?.amount ?? "") ?? 0;
  return t.setAsideId === id ? parseAmountToPaisa(t.amount) ?? 0 : 0;
}

/** The parts' amounts divided by what is left in each set-aside, or null when that can't be worked out. */
function byBalance(parts: FundPartDraft[], total: number | null, funds: SetAside[]): FundPartDraft[] | null {
  if (!total) return null;
  const shares = divideByBalance(total, parts.map((p) => funds.find((f) => f.id === p.setAsideId)?.remaining ?? 0));
  return shares && parts.map((p, i) => ({ ...p, amount: shares[i] > 0 ? paisaToDecimal(shares[i]) : "" }));
}

/** How much of one payment came out of each set-aside. Whatever the parts leave over is regular spending. */
function FundParts({ parts, total, funds, error, onChange }: {
  parts: FundPartDraft[];
  total: number | null;
  funds: SetAside[];
  error?: string;
  onChange: (parts: FundPartDraft[]) => void;
}) {
  const paisa = parts.map((p) => parseAmountToPaisa(p.amount));
  const sum = paisa.reduce<number>((a, v) => a + (v ?? 0), 0);
  const left = total !== null ? total - sum : null;
  const unused = funds.filter((f) => !parts.some((p) => p.setAsideId === f.id));
  const edit = (i: number, change: Partial<FundPartDraft>) => onChange(parts.map((p, j) => (j === i ? { ...p, ...change } : p)));
  // A part that was saved for a set-aside deleted since still shows, under its own label.
  const nameOf = (id: string) => funds.find((f) => f.id === id)?.name ?? "Removed set-aside";
  const label = (f: SetAside) => `${f.name} (${formatPaisa(Math.max(0, f.remaining))} left)`;
  const divided = byBalance(parts, total, funds);
  return (
    <fieldset className="full fund-parts">
      <legend>How much came out of each set-aside?</legend>
      {parts.map((p, i) => (
        <div className="fund-part" key={i}>
          <select aria-label={`Set-aside ${i + 1}`} value={p.setAsideId} onChange={(e) => edit(i, { setAsideId: e.target.value })}>
            {!funds.some((f) => f.id === p.setAsideId) && <option value={p.setAsideId}>{nameOf(p.setAsideId)}</option>}
            {funds.filter((f) => f.id === p.setAsideId || unused.includes(f)).map((f) => <option key={f.id} value={f.id}>{label(f)}</option>)}
          </select>
          <input
            aria-label={`Amount from ${nameOf(p.setAsideId)}`}
            inputMode="decimal"
            placeholder={left !== null && left > 0 && parts.every((o, j) => j === i || o.amount) ? paisaToDecimal(left) : "Amount"}
            value={p.amount}
            aria-invalid={!!p.amount && paisa[i] === null}
            onChange={(e) => edit(i, { amount: e.target.value })}
            // Leaving the one empty box, with the others filled in, takes what is left of the payment.
            onBlur={() => { if (!p.amount && left !== null && left > 0 && parts.every((o, j) => j === i || o.amount)) edit(i, { amount: paisaToDecimal(left) }); }}
          />
          <button type="button" className="btn sm ghost" onClick={() => onChange(parts.filter((_, j) => j !== i))} aria-label={`Remove ${nameOf(p.setAsideId)}`} title="Remove">✕</button>
        </div>
      ))}
      <div className="fund-parts-actions">
        {unused.length > 0 && parts.length < 10 && (
          <button type="button" className="btn sm" onClick={() => onChange([...parts, { setAsideId: (unused.find((f) => f.remaining > 0) ?? unused[0]).id, amount: "" }])}>+ Add a set-aside</button>
        )}
        {divided && (
          <button type="button" className="btn sm" onClick={() => onChange(divided)} title="A set-aside with more left pays more">Divide by what&apos;s left in each</button>
        )}
      </div>
      {total !== null && sum > 0 && (
        <p className={`small ${left !== null && left < 0 ? "fund-parts-over" : "muted"}`} aria-live="polite">
          {left! < 0
            ? `That is ${formatPaisa(-left!)} more than the payment of ${formatPaisa(total)}.`
            : left === 0
              ? `All ${formatPaisa(total)} comes out of these set-asides.`
              : `${formatPaisa(sum)} of ${formatPaisa(total)} comes out of set-asides. The other ${formatPaisa(left!)} is regular spending.`}
        </p>
      )}
      {error && <span className="err" role="alert">{error}</span>}
    </fieldset>
  );
}
