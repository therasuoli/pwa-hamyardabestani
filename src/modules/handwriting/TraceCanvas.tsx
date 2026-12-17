import { useEffect, useRef, useState } from 'react';
import type { TraceLetter } from '../../content/handwriting';
import { TRACE_TOLERANCE, TRACE_VIEWBOX } from '../../content/handwriting';
import { coverageOfTargets, type Point } from '../../utils/trace';

interface TraceCanvasProps {
  letter: TraceLetter;
  /** Called with coverage 0..1 after each "بررسی". */
  onCheck: (coverage: number) => void;
}

function toViewBox(e: React.PointerEvent<SVGSVGElement>): Point {
  const target = e.currentTarget as SVGSVGElement | null;
  // currentTarget is null when React delivers the event outside its dispatch
  // window — return a neutral point instead of crashing on getBoundingClientRect.
  if (!target || typeof target.getBoundingClientRect !== 'function') {
    return { x: 0, y: 0 };
  }
  const rect = target.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
  return {
    x: ((e.clientX - rect.left) / rect.width) * TRACE_VIEWBOX.width,
    y: ((e.clientY - rect.top) / rect.height) * TRACE_VIEWBOX.height,
  };
}

function pointsAttr(pts: Point[]): string {
  return pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
}

/**
 * Handwriting tracing surface: dashed guide strokes + start markers for the
 * target letter, freehand capture via Pointer Events, and coverage-based
 * accuracy evaluation. The stroke dataset lives in content/handwriting.ts.
 */
export function TraceCanvas({ letter, onCheck }: TraceCanvasProps) {
  const [drawn, setDrawn] = useState<Point[][]>([]);
  const [current, setCurrent] = useState<Point[]>([]);
  const [targets, setTargets] = useState<Point[][]>([]);
  const [strokeCount, setStrokeCount] = useState(0);
  const drawing = useRef(false);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);

  useEffect(() => {
    setDrawn([]);
    setCurrent([]);
    setStrokeCount(0);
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
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // capture is best-effort — freehand drawing still works without it
    }
    drawing.current = true;
    setCurrent([toViewBox(e)]);
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!drawing.current) return;
    // Read the pointer position NOW, while the event is being dispatched.
    // React may run the state updater below during the next render, when
    // e.currentTarget is already null — calling toViewBox inside the updater
    // crashed the whole page ("Cannot read properties of null").
    const p = toViewBox(e);
    setCurrent((c) => [...c, p]);
  }

  function handlePointerUp() {
    if (!drawing.current) return;
    drawing.current = false;
    if (current.length > 0) {
      const pts = current.length === 1 ? [current[0], current[0]] : current;
      setDrawn((d) => [...d, pts]);
      setStrokeCount((n) => n + 1);
    }
    setCurrent([]);
  }

  function handleUndo() {
    setDrawn((d) => d.slice(0, -1));
    setStrokeCount((n) => Math.max(0, n - 1));
  }

  function handleClear() {
    setDrawn([]);
    setStrokeCount(0);
  }

  function handleCheck() {
    const all = [...drawn, ...(current.length > 0 ? [current] : [])];
    const flatTargets = targets.flat();
    const coverage = coverageOfTargets(flatTargets, all, TRACE_TOLERANCE);
    onCheck(coverage);
  }

  const firstStrokeTargets = targets[0] ?? [];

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
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="img"
        aria-label={`نوشتن حرف ${letter.name}`}
      >
        {/* dashed target strokes */}
        <g fill="none" stroke="#cbd5e1" strokeWidth="5" strokeLinecap="round" strokeDasharray="0.1 9">
          {letter.strokes.map((s, i) => (
            <path
              key={`${letter.id}-${i}`}
              ref={(el) => {
                pathRefs.current[i] = el;
              }}
              d={s.d}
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
            disabled={strokeCount === 0}
            className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 disabled:opacity-40"
          >
            برگردان
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={strokeCount === 0}
            className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 disabled:opacity-40"
          >
            پاک کردن
          </button>
        </div>
        <button
          type="button"
          onClick={handleCheck}
          className="rounded-xl bg-success px-6 py-2 font-black text-white shadow active:scale-95"
        >
          بررسی
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-400">
        از نقطه سبز شروع کن و روی مسیر نقطه‌چین بکش. {letter.strokes.length > 1 ? `این حرف ${letter.strokes.length} قسمت دارد.` : ''}
      </p>
    </div>
  );
}
