#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Generate the handwriting trace dataset from the real Vazirmatn font outlines.

Why: the hand-authored strokes of v0.5.0 were crude geometric approximations
that did NOT match the letters the app displays (user report: «شماتیک بخش
خط‌نویسی هماهنگ با حروف نیست»). This script extracts the actual glyph outlines
from node_modules/vazirmatn/fonts/ttf/Vazirmatn-Regular.ttf, converts every
TrueType quadratic contour to explicit SVG Q segments, maps them into the
100×120 trace viewBox and classifies small closed contours (the dots of
ب پ ت ث …) as tap targets.

The output overwrites src/content/handwriting.ts — it is a GENERATED file,
keep the header banner intact so future edits go through this script.

Run:  python3 scripts/generate-handwriting.py
"""

import math
import re
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen

ROOT = Path(__file__).resolve().parent.parent
TTF = ROOT / "node_modules/vazirmatn/fonts/ttf/Vazirmatn-Regular.ttf"
ALPHABET_TS = ROOT / "src/content/alphabet.ts"
OUT_TS = ROOT / "src/content/handwriting.ts"
SHEET_PNG = Path("/tmp/trace-contact-sheet.png")

VIEW_W, VIEW_H = 100, 120
BASELINE_Y = 80
MAX_ASCENT_UNITS = 64      # tallest letter may reach y = 80 - 64 = 16
MAX_DESCENT_UNITS = 34     # deepest bowl may reach y = 80 + 34 = 114
DOT_AREA_MAX = 50000       # font units²: below this a closed contour is a dot

# Contours that must be classified as dots, per letter id — the script FAILS
# if classification disagrees (this is what keeps نقطه‌ها tappable).
# NOTE: in Vazirmatn the ISOLATED ی and ر carry no dots (the app shows the
# same shapes, so the trace guides match what the child sees).
EXPECTED_DOTS = {
    "be": 1, "pe": 3, "te": 2, "se": 3,
    "jim": 1, "che": 3, "khe": 1,
    "zal": 1, "ze": 1, "zhe": 3, "shin": 3,
    "zad": 1, "za": 1, "ghein": 1, "ghaf": 2, "fe": 1, "nun": 1,
}

DIGITS = [
    (0, "صفر"), (1, "یک"), (2, "دو"), (3, "سه"), (4, "چهار"),
    (5, "پنج"), (6, "شش"), (7, "هفت"), (8, "هشت"), (9, "نه"),
]


def parse_alphabet():
    """Read (id, char, name) pairs straight from src/content/alphabet.ts."""
    text = ALPHABET_TS.read_text(encoding="utf-8")
    pat = re.compile(
        r"\{\s*id:\s*'([^']+)'\s*,\s*char:\s*'([^']+)'\s*,\s*name:\s*'([^']+)'",
    )
    entries = []
    for m in pat.finditer(text):
        entries.append((m.group(1), m.group(2), m.group(3)))
    assert len(entries) == 32, f"expected 32 letters, parsed {len(entries)}"
    return entries


def flatten_qcurve(cur, controls, end):
    """TrueType qCurveTo with implied on-curve midpoints → explicit Q segs."""
    segs = []
    if len(controls) == 1:
        segs.append((cur, controls[0], end))
        return segs
    pts = list(controls) + [end]
    for i in range(len(pts) - 2):
        mid = ((pts[i][0] + pts[i + 1][0]) / 2.0, (pts[i][1] + pts[i + 1][1]) / 2.0)
        segs.append((cur, pts[i], mid))
        cur = mid
    segs.append((cur, pts[-2], pts[-1]))
    return segs


def get_contours(font, char):
    """Return list of contours; each contour = list of ('L'|'Q', pts) ops."""
    cmap = font.getBestCmap()
    if ord(char) not in cmap:
        raise SystemExit(f"glyph for {char!r} not in cmap")
    glyph_name = cmap[ord(char)]
    glyph_set = font.getGlyphSet()
    pen = DecomposingRecordingPen(glyph_set)
    glyph_set[glyph_name].draw(pen)

    contours = []
    cur = None
    contour = None
    for op, args in pen.value:
        if op == "moveTo":
            cur = args[0]
            contour = []
        elif op == "lineTo":
            contour.append(("L", (cur, args[0])))
            cur = args[0]
        elif op == "qCurveTo":
            controls = list(args[:-1])
            end = args[-1]
            for a, c, b in flatten_qcurve(cur, controls, end):
                contour.append(("Q", (a, c, b)))
            cur = end
        elif op == "curveTo":
            # Vazirmatn is TrueType (quadratic); cubic should not appear.
            raise SystemExit(f"cubic segment found in {glyph_name} — extend converter")
        elif op == "closePath":
            contour.append(("Z", ()))
            contours.append(contour)
            contour = None
        elif op == "endPath":
            contour.append(("Z", ()))
            contours.append(contour)
            contour = None
        else:
            raise SystemExit(f"unexpected pen op {op}")
    return contours


def contour_bbox_area(ops):
    """(bbox, abs shoelace area) in font units, quadratics flattened."""
    pts = []
    for kind, a in ops:
        if kind == "L":
            pts.append(a[0])
            pts.append(a[1])
        elif kind == "Q":
            pts.append(a[0])
            pts.append(a[1])
            pts.append(a[2])
    if len(pts) < 3:
        return (0, 0, 0, 0), 0.0
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    area = 0.0
    for i in range(len(pts)):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % len(pts)]
        area += x1 * y2 - x2 * y1
    return (min(xs), min(ys), max(xs), max(ys)), abs(area) / 2.0


def build_letters():
    font = TTFont(str(TTF))
    letters = [(lid, char, name) for lid, char, name in parse_alphabet()]
    digit_entries = [(f"digit-{n}", chr(0x06F0 + n), name) for n, name in DIGITS]

    # First pass: collect raw contours + global vertical extents to set scale.
    raw = {}
    max_ascent = 0.0
    max_descent = 0.0
    max_width = 0.0
    for lid, char, _name in letters + digit_entries:
        ops_list = get_contours(font, char)
        raw[lid] = ops_list
        for ops in ops_list:
            (x0, y0, x1, y1), _area = contour_bbox_area(ops)
            max_ascent = max(max_ascent, y1)
            max_descent = max(max_descent, -y0)
            max_width = max(max_width, x1 - x0)

    unit = min(MAX_ASCENT_UNITS / max_ascent, MAX_DESCENT_UNITS / max_descent)
    # Keep the widest glyph inside the frame too.
    unit = min(unit, (VIEW_W - 14) / max_width)
    print(f"unit scale = {unit:.5f} (ascent {max_ascent:.0f}, descent {max_descent:.0f}, widest {max_width:.0f})")

    entries = {}
    for lid, char, name in letters + digit_entries:
        ops_list = raw[lid]
        measured = []
        for ops in ops_list:
            bbox, area = contour_bbox_area(ops)
            measured.append((ops, bbox, area))
        # Center ALL contours of one glyph by the GLYPH's own bbox —
        # per-contour centering would stack the dots of ت پ ث on top of each
        # other instead of keeping their real horizontal positions.
        gx0 = min(b[0] for _o, b, _a in measured)
        gx1 = max(b[2] for _o, b, _a in measured)
        glyph_bbox = (gx0, gx1)
        # Largest contour is the letter body; small ones are dots.
        main_area = max(a for _o, _b, a in measured)
        strokes = []
        n_dots = 0
        for ops, bbox, area in sorted(measured, key=lambda t: -t[2]):
            is_dot = area < DOT_AREA_MAX and area < 0.25 * main_area
            d = ops_to_svg_path(ops, glyph_bbox, unit)
            if is_dot:
                n_dots += 1
                strokes.append({"d": d, "dot": True})
            else:
                strokes.append({"d": d})
        entries[lid] = {"char": char, "name": name, "strokes": strokes, "n_dots": n_dots}

    # Validate dot classification against the known Persian alphabet.
    ok = True
    for lid, expect in EXPECTED_DOTS.items():
        got = entries[lid]["n_dots"]
        if got != expect:
            print(f"  !! {lid}: expected {expect} dots, classified {got}")
            ok = False
    for lid, entry in entries.items():
        if lid not in EXPECTED_DOTS and entry["n_dots"] > 0:
            print(f"  !! {lid}: unexpected dots {entry['n_dots']}")
            ok = False
    if not ok:
        raise SystemExit("dot classification mismatch — tune DOT_AREA_MAX")
    return entries


def ops_to_svg_path(ops, glyph_bbox, unit):
    gx0, gx1 = glyph_bbox
    cx = (gx0 + gx1) / 2.0
    tx = 50.0  # horizontal center of the viewBox

    def px(x):
        return round((x - cx) * unit + tx, 2)

    def py(y):
        return round(BASELINE_Y - y * unit, 2)

    parts = []
    for kind, a in ops:
        if kind == "L":
            parts.append(f"L{px(a[1][0])},{py(a[1][1])}")
        elif kind == "Q":
            parts.append(f"Q{px(a[1][0])},{py(a[1][1])} {px(a[2][0])},{py(a[2][1])}")
        elif kind == "Z":
            parts.append("Z")
    if not parts or not parts[0].startswith("L"):
        first = ops[0][1][0]
        parts.insert(0, f"M{px(first[0])},{py(first[1])}")
    else:
        # replace leading L with M for the initial point
        parts[0] = "M" + parts[0][1:]
    return "".join(parts)


def render_contact_sheet(entries, letters, digits):
    """Rasterize the outlines for a quick human sanity check."""
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        print("Pillow missing — skip contact sheet")
        return
    cols, cell = 7, 220
    rows = math.ceil((len(letters) + len(digits)) / cols)
    img = Image.new("RGB", (cols * cell, rows * cell), "white")
    draw = ImageDraw.Draw(img)
    try:
        label_font = ImageFont.truetype(str(TTF), 34)
    except OSError:
        label_font = ImageFont.load_default()

    def draw_entry(lid, char, name, gx, gy):
        ox, oy = gx * cell + 10, gy * cell + 10
        for stroke in entries[lid]["strokes"]:
            pts = flatten_for_check(stroke["d"])
            # viewBox → cell pixels
            poly = [(ox + x / VIEW_W * (cell - 20), oy + y / VIEW_H * (cell - 20)) for x, y in pts]
            color = "orange" if stroke.get("dot") else "black"
            draw.polygon(poly, outline=color, width=2)
        draw.text((ox + (cell - 20) / 2 - 12, oy + cell - 60), char, font=label_font, fill="indigo")

    for i, (lid, char, name) in enumerate(letters):
        draw_entry(lid, char, name, i % cols, i // cols)
    base = len(letters)
    for i, (lid, char, name) in enumerate(digits):
        draw_entry(lid, char, name, (base + i) % cols, (base + i) // cols)
    img.save(SHEET_PNG)
    print(f"contact sheet → {SHEET_PNG}")


def flatten_for_check(d):
    """Tiny flattener mirroring utils/trace.ts for the contact sheet."""
    tokens = re.findall(r"([MLQZ])([^MLQZ]*)", d)
    cur = (0.0, 0.0)
    pts = []
    for cmd, body in tokens:
        nums = [float(v) for v in re.findall(r"-?\d+\.?\d*", body)]
        if cmd == "M":
            cur = (nums[0], nums[1])
            pts.append(cur)
        elif cmd == "L":
            for i in range(0, len(nums), 2):
                cur = (nums[i], nums[i + 1])
                pts.append(cur)
        elif cmd == "Q":
            for i in range(0, len(nums), 4):
                c = (nums[i], nums[i + 1])
                e = (nums[i + 2], nums[i + 3])
                for t in [k / 16 for k in range(1, 17)]:
                    x = (1 - t) ** 2 * cur[0] + 2 * (1 - t) * t * c[0] + t * t * e[0]
                    y = (1 - t) ** 2 * cur[1] + 2 * (1 - t) * t * c[1] + t * t * e[1]
                    pts.append((x, y))
                cur = e
        elif cmd == "Z":
            if pts:
                pts.append(pts[0])
    return pts


def emit_ts(entries, letters, digits):
    def stroke_block(entry, indent):
        lines = []
        for s in entry["strokes"]:
            if s.get("dot"):
                lines.append(f"{indent}{{ d: '{s['d']}', dot: true }},")
            else:
                lines.append(f"{indent}{{ d: '{s['d']}' }},")
        return "\n".join(lines)

    def entry_block(lid, indent):
        e = entries[lid]
        return (
            f"{indent}{{\n"
            f"{indent}  id: '{lid}',\n"
            f"{indent}  char: '{e['char']}',\n"
            f"{indent}  name: '{e['name']}',\n"
            f"{indent}  strokes: [\n{stroke_block(e, indent + '    ')}\n{indent}  ],\n"
            f"{indent}}},"
        )

    letter_entries = "\n".join(entry_block(lid, "  ") for lid, _c, _n in letters)
    digit_entries = "\n".join(
        f"  {{\n    id: '{lid}',\n    char: '{entries[lid]['char']}',\n"
        f"    name: '{entries[lid]['name']}',\n    audioId: 'num-{lid.split('-')[1]}',\n"
        f"    strokes: [\n{stroke_block(entries[lid], '      ')}\n    ],\n  }},"
        for lid, _c, _n in digits
    )

    banner = f"""/**
 * GENERATED FILE — do not hand-edit; run `python3 scripts/generate-handwriting.py`.
 *
 * Trace outlines are the REAL glyph contours of Vazirmatn (the same font the
 * whole app renders with), extracted with fontTools and mapped into the
 * {VIEW_W}×{VIEW_H} viewBox (baseline y={BASELINE_Y}). Because the guide now IS the letter's
 * own outline, the tracing schematic finally matches the letters exactly —
 * this fixes the v0.5.0 report «شماتیک هماهنگ با حروف نیست» and the low
 * accuracy scores that came from tracing wrong shapes.
 *
 * Paths use only M/L/Q/Z commands (TrueType quadratic contours).
 * Small closed contours are the dots of ب پ ت ث … and are marked `dot: true`
 * so TraceCanvas turns them into tap rings.
 */

import {{ PERSIAN_ALPHABET }} from './alphabet';

export const TRACE_VIEWBOX = {{ width: {VIEW_W}, height: {VIEW_H} }} as const;
export const TRACE_BASELINE_Y = {BASELINE_Y};

export interface StrokeDef {{
  /** SVG path (M/L/Q/Z only). */
  d: string;
  /** Dots (ب، ت …) are evaluated as a tap inside their ring. */
  dot?: boolean;
}}

export interface TraceLetter {{
  id: string;
  char: string;
  name: string;
  strokes: StrokeDef[];
  /** Audio id spoken on the trace page (default: `letter-${{id}}`). */
  audioId?: string;
}}

/** Score (0..1) of drawn ink INSIDE the outline needed to pass. */
export const TRACE_PASS_COVERAGE = 0.75;
/** Points this far outside an outline still count as «inside» (kid-kind grace). */
export const TRACE_EDGE_GRACE = 2.5;
/** Minimum drawn ink length (viewBox units) so a single tap never passes. */
export const TRACE_MIN_INK = 22;

export const TRACE_LETTERS: TraceLetter[] = [
{letter_entries}
];

/* ------------------------------------------------------------------ */
/* Digit studio (۰ تا ۹) — same tracing surface, num-*.mp3 names       */
/* ------------------------------------------------------------------ */

export const TRACE_DIGITS: TraceLetter[] = [
{digit_entries}
];

export function findTraceLetter(id: string): TraceLetter | undefined {{
  return TRACE_LETTERS.find((l) => l.id === id) ?? TRACE_DIGITS.find((d) => d.id === id);
}}

export function findTraceDigit(id: string): TraceLetter | undefined {{
  return TRACE_DIGITS.find((d) => d.id === id);
}}

/** Audio id spoken on the trace page for a trace entry. */
export function traceAudioId(entry: TraceLetter): string {{
  return entry.audioId ?? `letter-${{entry.id}}`;
}}

/**
 * Every letter of the alphabet must have a trace exercise with the same id
 * and the same character — the invariant that keeps the «تمرین خط» button
 * working on all 32 letter detail pages.
 */
export function missingTraceLetters(): string[] {{
  return PERSIAN_ALPHABET.filter((a) => !TRACE_LETTERS.some((t) => t.id === a.id)).map((a) => a.id);
}}
"""
    OUT_TS.write_text(banner, encoding="utf-8")
    print(f"wrote {OUT_TS} ({OUT_TS.stat().st_size // 1024} KiB)")


def main():
    letters = parse_alphabet()
    digits = [(f"digit-{n}", chr(0x06F0 + n), name) for n, name in DIGITS]
    entries = build_letters()
    emit_ts(entries, letters, digits)
    render_contact_sheet(entries, letters, digits)
    print("OK")


if __name__ == "__main__":
    main()
