import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { TraceCanvas } from '../modules/handwriting/TraceCanvas';
import { TracePage } from '../modules/handwriting/TracePage';
import { findTraceLetter } from '../content/handwriting';
import { addStudent, wipeAllData } from '../services/db';
import { useAppStore } from '../store/app-store';

/**
 * Regression test for the production crash
 * "TypeError: Cannot read properties of null (reading 'getBoundingClientRect')".
 *
 * The old implementation read e.currentTarget inside the setCurrent updater.
 * React runs queued updaters during the NEXT render, when the synthetic
 * event's currentTarget is already null — so a second pointermove during
 * drawing crashed the whole page (white screen). These tests replay exactly
 * that sequence and assert the component survives and records the stroke.
 */

const ALEF = findTraceLetter('alef')!;

function traceCanvasSvg(): SVGSVGElement {
  return document.querySelector('svg[role="img"]') as SVGSVGElement;
}

beforeEach(async () => {
  await wipeAllData();
  const student = await addStudent({ name: 'سارا', grade: 1 });
  useAppStore.getState().setActiveStudent(student.id!);
});

afterEach(() => {
  cleanup();
  useAppStore.getState().setActiveStudent(null);
});

describe('TraceCanvas — pointer drawing must never crash (regression)', () => {
  it('survives two pointermove events before a re-render and records the stroke', async () => {
    render(
      <MemoryRouter initialEntries={['/handwriting/alef']}>
        <Routes>
          <Route path="/handwriting/:id" element={<TracePage />} />
        </Routes>
      </MemoryRouter>,
    );

    const svg = (await screen.findByRole('img', { name: /نوشتن حرف/ })) as unknown as SVGSVGElement;
    expect(svg).toBeTruthy();

    // The student starts drawing...
    fireEvent.pointerDown(svg, { pointerId: 1, clientX: 10, clientY: 20 });
    // ...and moves the finger FAST: two moves are queued before React
    // re-renders (this exact order crashed the app in production).
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 12, clientY: 40 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 15, clientY: 60 });
    fireEvent.pointerUp(svg, { pointerId: 1 });

    // The component must still be mounted...
    expect(traceCanvasSvg()).toBeTruthy();
    // ...and the freehand stroke must be recorded as a polyline. Under heavy
    // parallel test load the commit render can land a tick later — wait for
    // it instead of failing on timing (the full suite ran this flaky once).
    await waitFor(() => {
      expect(svg.querySelectorAll('polyline').length).toBeGreaterThanOrEqual(1);
    });
    // Points must be finite numbers (no NaN/undefined leaked into the DOM).
    const polylines = svg.querySelectorAll('polyline');
    const points = polylines[0].getAttribute('points') ?? '';
    for (const pair of points.split(' ')) {
      const [x, y] = pair.split(',').map(Number);
      expect(Number.isFinite(x)).toBe(true);
      expect(Number.isFinite(y)).toBe(true);
    }
  });

  it('keeps working when the browser reports a zero-size canvas', () => {
    render(<TraceCanvas letter={ALEF} onCheck={() => {}} />);
    const svg = traceCanvasSvg();

    // jsdom reports getBoundingClientRect() as 0×0 — drawing must still work
    // without dividing by zero (points fall back to the neutral 0,0).
    fireEvent.pointerDown(svg, { pointerId: 1, clientX: 5, clientY: 5 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 6, clientY: 6 });
    fireEvent.pointerUp(svg, { pointerId: 1 });

    expect(traceCanvasSvg()).toBeTruthy();
    expect(svg.querySelectorAll('polyline').length).toBe(1);
  });

  it('records a FAST TAP (pointerdown → pointerup with no re-render between) — the letter dots scenario', () => {
    // Children tap the dots of ب ت ث ن پ ی within a single frame. The old
    // implementation read the `current` STATE in handlePointerUp; when the
    // tap completed before React re-rendered, that state was still [] and
    // the tap silently vanished → «بررسی» always failed. The fix commits
    // the stroke from the authoritative ref instead.
    render(<TraceCanvas letter={findTraceLetter('be')!} onCheck={() => {}} />);
    const svg = traceCanvasSvg();

    fireEvent.pointerDown(svg, { pointerId: 1, clientX: 50, clientY: 99 });
    fireEvent.pointerUp(svg, { pointerId: 1 });

    expect(svg.querySelectorAll('polyline').length).toBe(1);
    const points = svg.querySelector('polyline')?.getAttribute('points') ?? '';
    // A one-point tap is duplicated so the polyline renders at all.
    expect(points.split(' ').length).toBe(2);
  });

  it('keeps drawing across many moves without re-render pauses (final points never lost)', () => {
    render(<TraceCanvas letter={ALEF} onCheck={() => {}} />);
    const svg = traceCanvasSvg();

    fireEvent.pointerDown(svg, { pointerId: 1, clientX: 10, clientY: 20 });
    for (let i = 1; i <= 12; i++) {
      fireEvent.pointerMove(svg, { pointerId: 1, clientX: 10 + i, clientY: 20 + i * 5 });
      // deliberately NO re-render wait — burst of moves
    }
    fireEvent.pointerUp(svg, { pointerId: 1 });

    const points = svg.querySelector('polyline')?.getAttribute('points') ?? '';
    // All 13 points (1 down + 12 moves) must be committed — not truncated.
    expect(points.split(' ').length).toBe(13);
  });
});
