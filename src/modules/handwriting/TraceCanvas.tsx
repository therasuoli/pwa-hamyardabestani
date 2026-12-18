import { useEffect, useMemo, useRef, useState } from 'react';
import type { TraceLetter } from '../../content/handwriting';
import { TRACE_EDGE_GRACE, TRACE_MIN_INK, TRACE_VIEWBOX } from '../../content/handwriting';
import {
  evaluateTracing,
  flattenPath,
  polygonCentroid,
  traceStartPoint,
  type Point,
  type TraceCheckResult,
} from '../../utils/trace';

interface TraceCanvasProps {
  letter: TraceLetter;
  /** Called after each «بررسی»: accuracy 0..1 plus dot/ink flags. */
  onCheck: (accuracy: number, details: TraceCheckResult) => void;
}

/** Radius around a dot center that counts as a successful tap (rings are 6). */
const DOT_TAP_RADIUS = 5;

function toViewBoxWithRect(
  clientX: number,
  clientY: number,
  rect: DOMRect | null,
): Point {
  // A null/zero rect (element detached, display:none, jsdom) must never
  // produce NaN or a crash — fall back to a neutral point instead.
  if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
  return {
    x: ((clientX - rect.left) / rect.width) * TRACE_VIEWBOX.width,
    y: ((clientY - rect.top) / rect.height) * TRACE_VIEWBOX.height,
  };
}

function pointsAttr(pts: Point[]): string {
  return pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
}

/**
 * Handwriting tracing surface. The dashed guide is the letter's REAL
 * Vazirmatn outline (generated dataset), so what the child traces finally
 * matches the letter shown everywhere in the app. Freehand capture via
 * Pointer Events; accuracy = share of ink inside the outline.
 *
 * Input reliability (regression-tested, unchanged since v0.5.0):
 * - The in-progress stroke lives in a ref (`strokeRef`) — the authoritative
 *   point list. React state can be stale between renders, which silently
 *   DROPPED fast taps (the dots of ب ت ث ن پ) and lost the final points
 *   of quick strokes.
 * - The canvas rect is measured once per stroke at pointerdown, not on every
 *   move — removes per-move layout reads and stays correct while the event
 *   is still being dispatched (currentTarget can be null afterwards).
 */
export function TraceCanvas({ letter, onCheck }: TraceCanvasProps) {
  const [drawn, setDrawn] = useState<Point[][]>([]);
  const [current, setCurrent] = useState<Point[]>([]);
  const drawing = useRef(false);
  /** Authoritative in-progress stroke — never stale, read at pointerup. */
  const strokeRef = useRef<Point[]>([]);
  /** Canvas rect measured once at pointerdown for the whole stroke. */
  const rectRef = useRef<DOMRect | null>(null);

  // Outline geometry is pure TS now (no browser-only getTotalLength), so the
  // guide works — and is evaluated — identically on every device and in tests.
  const outlines = useMemo(
    () => letter.strokes.map((s) => ({ dot: s.dot === true, pts: flattenPath(s.d) })),
    [letter],
  );
  const startPoint = useMemo(() => traceStartPoint(letter.strokes), [letter]);

  useEffect(() => {
    setDrawn([]);
    setCurrent([]);
    strokeRef.current = [];
    rectRef.current = null;
    drawing.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letter.id]);

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    const target = e.currentTarget as SVGSVGElement | null;
    try {
      target?.setPointerCapture(e.pointerId);
    } catch {
      // capture is best-effort — freehand drawing still works without it
    }
    // Measure once per stroke: no layout reads on every pointermove.
    rectRef.current =
      target && typeof target.getBoundingClientRect === 'function'
        ? target.getBoundingClientRect()
        : null;
    drawing.current = true;
    const p = toViewBoxWithRect(e.clientX, e.clientY, rectRef.current);
    strokeRef.current = [p];
    setCurrent([p]);
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!drawing.current) return;
    // Compute the point NOW, while the event is being dispatched, from the
    // rect captured at pointerdown — never inside a state updater, where
    // React may run it after dispatch (currentTarget already null).
    const p = toViewBoxWithRect(e.clientX, e.clientY, rectRef.current);
    strokeRef.current = [...strokeRef.current, p];
    setCurrent((c) => [...c, p]);
  }

  /** Commit the in-progress stroke from the ref (authoritative, not state). */
  function finishStroke() {
    if (!drawing.current) return;
    drawing.current = false;
    const pts = strokeRef.current;
    strokeRef.current = [];
    if (pts.length > 0) {
      // A single-point stroke (quick tap — exactly how the letter dots are
      // written) still needs two points so the polyline renders.
      const committed = pts.length === 1 ? [pts[0], pts[0]] : pts;
      setDrawn((d) => [...d, committed]);
    }
    setCurrent([]);
  }

  function handleUndo() {
    setDrawn((d) => d.slice(0, -1));
  }

  function handleClear() {
    setDrawn([]);
  }

  function handleCheck() {
    const all = [...drawn, ...(strokeRef.current.length > 0 ? [strokeRef.current] : [])];
    const details = evaluateTracing(letter.strokes, all, {
      grace: TRACE_EDGE_GRACE,
      minInk: TRACE_MIN_INK,
      dotRadius: DOT_TAP_RADIUS,
    });
    onCheck(details.accuracy, details);
  }

  /** Centers of the letter dots (ب پ ت ث …) for the visible «tap here» rings. */
  const dotCenters = useMemo(
    () =>
      outlines
        .map((o, i) =>
          o.dot && o.pts.length >= 3
            ? { ...polygonCentroid(o.pts), key: `${letter.id}-dot-${i}` }
            : null,
        )
        .filter((c): c is { x: number; y: number; key: string } => c !== null),
    [letter.id, outlines],
  );

  return (
    <div>
      <svg
        viewBox={`0 0 ${TRACE_VIEWBOX.width} ${TRACE_VIEWBOX.height}`}
        className="mx-auto block w-full touch-none rounded-2xl border-2 border-dashed border-slate-200 bg-white"
        style={{
          touchAction: 'none',
          // Keep the whole canvas (plus the action row below it) on screen:
          // height follows the 100:120 viewBox aspect, so the width is capped
          // to 52% of the viewport height. No letterboxing, mapping stays exact.
          maxWidth: 'calc(52vh * 100 / 120)',
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        role="img"
        aria-label={`نوشتن ${letter.id.startsWith('digit-') ? 'عدد' : 'حرف'} ${letter.name}`}
      >
        {/* solid light-gray REAL-letter outlines — dot contours hide their line */}
        <g fill="none" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          {letter.strokes.map((s, i) => (
            <path key={`${letter.id}-${i}`} d={s.d} style={s.dot ? { stroke: 'transparent' } : undefined} />
          ))}
        </g>

        {/* visible rings marking the dots to tap (ب پ ت ث چ …) */}
        <g>
          {dotCenters.map((c) => (
            <circle
              key={c.key}
              cx={c.x}
              cy={c.y}
              r="6"
              fill="none"
              stroke="#f59e0b"
              strokeWidth="1.6"
              strokeDasharray="2.5 2.5"
            />
          ))}
        </g>

        {/* green «شروع» marker on the rightmost point of the body outline */}
        {startPoint && (
          <g>
            <circle cx={startPoint.x} cy={startPoint.y} r="2.4" fill="#16a34a" />
            <circle cx={startPoint.x} cy={startPoint.y} r="4.6" fill="none" stroke="#16a34a" strokeWidth="0.8" opacity="0.6" />
          </g>
        )}

        {/* drawn strokes */}
        <g fill="none" stroke="#4f46e5" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          {drawn.map((pts, i) => (
            <polyline key={i} points={pointsAttr(pts)} />
          ))}
          {current.length > 0 && <polyline points={pointsAttr(current)} />}
        </g>
      </svg>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={drawn.length === 0}
            className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 disabled:opacity-40"
          >
            برگردان
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={drawn.length === 0}
            className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 disabled:opacity-40"
          >
            پاک کردن
          </button>
        </div>
        <button
          type="button"
          onClick={handleCheck}
          disabled={drawn.length === 0}
          className="rounded-xl bg-success px-6 py-2 font-black text-white shadow transition active:scale-95 disabled:opacity-40"
        >
          بررسی
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-400">
        از نقطه سبز شروع کن و داخل مسیر بنویس — مدادت نباید از خط بیرون بزند.{' '}
        {dotCenters.length > 0 ? 'دایره‌های زرد را هم بزن.' : ''}
      </p>
    </div>
  );
}
