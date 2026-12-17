import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
    // ...and the freehand stroke must be recorded as a polyline.
    const polylines = svg.querySelectorAll('polyline');
    expect(polylines.length).toBeGreaterThanOrEqual(1);
    // Points must be finite numbers (no NaN/undefined leaked into the DOM).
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
});
