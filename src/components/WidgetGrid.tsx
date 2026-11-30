"use client";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { FULL_WIDTH, WIDGET_LABEL, moveWidget, type WidgetId } from "@/lib/dashboard-layout";

/** How much of a shared row a card takes: the charts and the balance card get the wider side. */
const GROW: Partial<Record<WidgetId, number>> = { balance: 1.6, trend: 2.5 };

type Drag = {
  id: WidgetId;
  pointerId: number;
  /** Where in the card it was grabbed. */
  grabX: number;
  grabY: number;
  /** The pointer now. */
  x: number;
  y: number;
  /** How far the card is shifted from its place in the layout. */
  tx: number;
  ty: number;
  /** The card last swapped with, so it isn't swapped straight back while the pointer is still over it. */
  last: WidgetId | null;
  moved: boolean;
};

function GripIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
      {[3, 7, 11].map((y) => [4.5, 9.5].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" fill="currentColor" />))}
    </svg>
  );
}

/**
 * The Overview cards in the owner's order. In arrange mode each card gets a handle to drag it by
 * (mouse, finger or pen, through pointer events) and arrows to move it one place with a tap or the keyboard.
 * `onReorder` is called live while dragging; `commit` is true once the card is dropped or an arrow is pressed.
 */
export default function WidgetGrid({ order, items, arranging, onReorder }: {
  order: WidgetId[];
  items: Partial<Record<WidgetId, ReactNode>>;
  arranging: boolean;
  onReorder: (next: WidgetId[], commit: boolean) => void;
}) {
  const els = useRef(new Map<WidgetId, HTMLDivElement>());
  const drag = useRef<Drag | null>(null);
  const rects = useRef(new Map<WidgetId, { x: number; y: number }>());
  const raf = useRef<number | null>(null);
  const [dragging, setDragging] = useState<WidgetId | null>(null);
  const orderRef = useRef(order);
  orderRef.current = order;
  const visible = order.filter((id) => items[id] != null);
  const visibleRef = useRef(visible);
  visibleRef.current = visible;

  /** Page positions of every card, to animate the others sliding into their new places. */
  const snapshot = () => {
    const m = new Map<WidgetId, { x: number; y: number }>();
    els.current.forEach((el, id) => {
      const r = el.getBoundingClientRect();
      const d = drag.current?.id === id ? drag.current : null;
      m.set(id, { x: r.left + window.scrollX - (d?.tx ?? 0), y: r.top + window.scrollY - (d?.ty ?? 0) });
    });
    return m;
  };

  /** Keeps the dragged card under the pointer, wherever the layout has put it. */
  const place = () => {
    const d = drag.current;
    const el = d && els.current.get(d.id);
    if (!d || !el) return;
    const r = el.getBoundingClientRect();
    d.tx = d.x - d.grabX - (r.left - d.tx);
    d.ty = d.y - d.grabY - (r.top - d.ty);
    el.style.transform = `translate3d(${d.tx}px, ${d.ty}px, 0)`;
  };

  useLayoutEffect(() => {
    const before = rects.current;
    const after = snapshot();
    after.forEach((p, id) => {
      const was = before.get(id);
      if (!was || id === drag.current?.id) return;
      const dx = was.x - p.x, dy = was.y - p.y;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      els.current.get(id)?.animate?.([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 180, easing: "cubic-bezier(.2,.7,.3,1)" });
    });
    rects.current = after;
    place();
  }, [order]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);

  const hitTest = () => {
    const d = drag.current;
    if (!d) return;
    let over: WidgetId | null = null;
    for (const id of visibleRef.current) {
      if (id === d.id) continue;
      const r = els.current.get(id)?.getBoundingClientRect();
      if (r && d.x >= r.left && d.x <= r.right && d.y >= r.top && d.y <= r.bottom) { over = id; break; }
    }
    if (over === d.last) return;
    d.last = over;
    if (!over) return;
    const cur = orderRef.current;
    const next = moveWidget(cur, d.id, cur.indexOf(over));
    d.moved = true;
    rects.current = snapshot();
    onReorder(next, false);
  };

  /** Scrolls the page while a card is held near the top or bottom edge, so it can travel past the screen. */
  const tick = () => {
    const d = drag.current;
    if (!d) return;
    const edge = 72;
    const tabbar = window.matchMedia("(max-width: 860px)").matches ? 90 : 0;
    const bottom = window.innerHeight - tabbar;
    const speed = d.y < edge ? -Math.ceil((edge - d.y) / 6) : d.y > bottom - edge ? Math.ceil((d.y - (bottom - edge)) / 6) : 0;
    if (speed) {
      window.scrollBy(0, speed);
      place();
      hitTest();
    }
    raf.current = requestAnimationFrame(tick);
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>, id: WidgetId) => {
    if (e.button !== 0 || drag.current) return;
    const el = els.current.get(id);
    if (!el) return;
    e.preventDefault();
    const r = el.getBoundingClientRect();
    drag.current = { id, pointerId: e.pointerId, grabX: e.clientX - r.left, grabY: e.clientY - r.top, x: e.clientX, y: e.clientY, tx: 0, ty: 0, last: null, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    rects.current = snapshot();
    setDragging(id);
    document.body.classList.add("dw-dragging");
    raf.current = requestAnimationFrame(tick);
  };

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;
    d.x = e.clientX;
    d.y = e.clientY;
    place();
    hitTest();
  };

  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;
    const el = els.current.get(d.id);
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = null;
    drag.current = null;
    document.body.classList.remove("dw-dragging");
    if (el) {
      // Glide from where it was let go into its slot.
      const from = el.style.transform;
      el.style.transform = "";
      if (from) el.animate?.([{ transform: from }, { transform: "none" }], { duration: 160, easing: "ease-out" });
    }
    setDragging(null);
    rects.current = snapshot();
    if (d.moved) onReorder(orderRef.current, true);
  };

  /** One place up or down among the cards that are showing. */
  const step = (id: WidgetId, dir: -1 | 1) => {
    const i = visible.indexOf(id);
    const other = visible[i + dir];
    if (!other) return;
    rects.current = snapshot();
    onReorder(moveWidget(order, id, order.indexOf(other)), true);
  };

  return (
    <div className={`dash-widgets${arranging ? " arranging" : ""}`}>
      {visible.map((id, i) => (
        <div
          key={id}
          ref={(el) => { if (el) els.current.set(id, el); else els.current.delete(id); }}
          className={`dw${FULL_WIDTH.has(id) ? " full" : ""}${dragging === id ? " dragging" : ""}`}
          style={{ flexGrow: GROW[id] ?? 1 }}
          data-widget={id}
        >
          {arranging && (
            <div
              className="dw-handle"
              onPointerDown={(e) => onDown(e, id)}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              title="Drag to move"
            >
              <span className="dw-grip"><GripIcon /></span>
              <span className="dw-name">{WIDGET_LABEL[id]}</span>
              <span className="dw-steps" onPointerDown={(e) => e.stopPropagation()}>
                <button type="button" className="btn sm ghost" onClick={() => step(id, -1)} disabled={i === 0} aria-label={`Move ${WIDGET_LABEL[id]} up`}>↑</button>
                <button type="button" className="btn sm ghost" onClick={() => step(id, 1)} disabled={i === visible.length - 1} aria-label={`Move ${WIDGET_LABEL[id]} down`}>↓</button>
              </span>
            </div>
          )}
          <div className="dw-body" data-empty={`${WIDGET_LABEL[id]} shows here once there is something to show`} inert={arranging || undefined}>
            {items[id]}
          </div>
        </div>
      ))}
    </div>
  );
}
