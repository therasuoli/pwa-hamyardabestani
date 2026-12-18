import { useEffect, useRef, useState } from 'react';
import type { TraceLetter } from '../../content/handwriting';
import { TRACE_TOLERANCE, TRACE_VIEWBOX } from '../../content/handwriting';
import { coverageOfTargets, type Point } from '../../utils/trace';

interface TraceCanvasProps {
  letter: TraceLetter;
  /** Called with coverage 0..1 after each "بررسی". */
  onCheck: (coverage: number) => void;
}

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
 * Handwriting tracing surface: dashed guide strokes + start markers for the
 * target letter, freehand capture via Pointer Events, and coverage-based
 * accuracy evaluation. The stroke dataset lives in content/handwriting.ts.
 *
 * Input reliability (regression-tested):
 * - The in-progress stroke lives in a ref (`strokeRef`) — the authoritative
 *   point list. React state can be stale between renders, which silently
 *   DROPPED fast taps (the dots of ب ت ث ن پ ی) and lost the final points
 *   of quick strokes.
 * - The canvas rect is measured once per stroke at pointerdown, not on every
 *   move — removes per-move layout reads and stays correct while the event
 *   is still being dispatched (currentTarget can be null afterwards).
 */
export function TraceCanvas({ letter, onCheck }: TraceCanvasProps) {
  const [drawn, setDrawn] = useState<Point[][]>([]);
  const [current, setCurrent] = useState<Point[]>([]);
  const [targets, setTargets] = useState<Point[][]>([]);
  const drawing = useRef(false);
  /** Authoritative in-progress stroke — never stale, read at pointerup. */
  const strokeRef = useRef<Point[]>([]);
  /** Canvas rect measured once at pointerdown for the whole stroke. */
  const rectRef = useRef<DOMRect | null>(null);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);

  useEffect(() => {
    setDrawn([]);
    setCurrent([]);
    strokeRef.current = [];
    rectRef.current = null;
    drawing.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letter.id]);

  // Sample points along each target path (browser SVG geometry API).
  useEffect(() => {
    const sampled: Point[][] = [];
    for (let i = 0; i < letter.strokes.length; i++) {
      const el = pathRefs.current[i];
      if (!el) continue;
      try {
        const len = el.getTotalLength();
        const steps = Math.max(10, Math.ceil(len / 2.5));
        const pts: Point[] = [];
        for (let j = 0; j <= steps; j++) {
          const p = el.getPointAtLength((len * j) / steps);
          pts.push({ x: p.x, y: p.y });
        }
        sampled.push(pts);
      } catch {
        // geometry API unavailable — skip evaluation
      }
    }
    setTargets(sampled);
  }, [letter.id, letter.strokes.length]);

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
    const flatTargets = targets.flat();
    const coverage = coverageOfTargets(flatTargets, all, TRACE_TOLERANCE);
    onCheck(coverage);
  }

  const firstStrokeTargets = targets[0] ?? [];
  /** Center of each dot target (sampled), for the visible «tap here» rings. */
  const dotCenters = letter.strokes
    .map((s, i) => {
      if (!s.dot) return null;
      const pts = targets[i];
      if (!pts || pts.length === 0) return null;
      const mid = pts[Math.floor(pts.length / 2)];
      return { x: mid.x, y: mid.y, key: `${letter.id}-dot-${i}` };
    })
    .filter((c): c is { x: number; y: number; key: string } => c !== null);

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
        {/* dashed target strokes — dot strokes hide their tiny line, a ring marks them */}
        <g fill="none" stroke="#cbd5e1" strokeWidth="5" strokeLinecap="round" strokeDasharray="0.1 9">
          {letter.strokes.map((s, i) => (
            <path
              key={`${letter.id}-${i}`}
              ref={(el) => {
                pathRefs.current[i] = el;
              }}
              d={s.d}
              style={s.dot ? { stroke: 'transparent' } : undefined}
            />
          ))}
        </g>

        {/* visible rings marking the dots to tap (ب پ ت ث چ ژ …) */}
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

        {/* start dot + direction arrow for the first stroke */}
        {firstStrokeTargets.length > 2 && (
          <g>
            <circle cx={firstStrokeTargets[0].x} cy={firstStrokeTargets[0].y} r="2.2" fill="#16a34a" />
            <line
              x1={firstStrokeTargets[0].x}
              y1={firstStrokeTargets[0].y}
              x2={firstStrokeTargets[2].x}
              y2={firstStrokeTargets[2].y}
              stroke="#16a34a"
              strokeWidth="1.2"
            />
            <circle cx={firstStrokeTargets[2].x} cy={firstStrokeTargets[2].y} r="1.3" fill="#16a34a" />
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
        از نقطه سبز شروع کن و روی مسیر نقطه‌چین بکش.{' '}
        {letter.strokes.length > 1
          ? `این ${letter.id.startsWith('digit-') ? 'عدد' : 'حرف'} ${letter.strokes.length} قسمت دارد.`
          : ''}
      </p>
    </div>
  );
}
