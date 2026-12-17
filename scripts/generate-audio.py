#!/usr/bin/env python3
"""
Generate the Persian audio assets (MP3) for Hamyar Dabestani.

Uses Microsoft Edge neural TTS (voice: fa-IR-DilaraNeural, a warm female
Persian voice) to render every letter name, example word, reading word,
number 0..100 (+ hundreds & 1000), quiz prompt templates and feedback
phrases into `public/audio/<id>.mp3`.

The inventory is parsed directly from the TypeScript content files
(`src/content/alphabet.ts`, `src/content/reading-words.ts`) so the audio
set always stays in sync with the app content. Re-run after adding words:

    pip install edge-tts
    python scripts/generate-audio.py

Every generated file is verified to exist and be non-trivial in size.
"""
from __future__ import annotations

import asyncio
import re
import sys
from pathlib import Path

try:
    import edge_tts
except ImportError:
    sys.exit("edge-tts is required: pip install edge-tts")

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src" / "content"
OUT = ROOT / "public" / "audio"

VOICE = "fa-IR-DilaraNeural"
RATE = "-8%"  # slightly slower, friendly for young readers
CONCURRENCY = 8

# ---------------------------------------------------------------- parsing


def parse_alphabet() -> list[dict[str, str]]:
    """Extract id/name/exampleWord tuples from src/content/alphabet.ts."""
    text = (SRC / "alphabet.ts").read_text(encoding="utf-8")
    pattern = re.compile(
        r"\{\s*id:\s*'([^']+)'\s*,\s*char:\s*'([^']+)'\s*,\s*name:\s*'([^']+)'\s*,"
        r"\s*nameLatin:\s*'([^']+)'\s*,\s*exampleWord:\s*'([^']+)'\s*,"
        r"\s*exampleCategory:\s*'([^']+)'\s*\}",
        re.UNICODE,
    )
    out = []
    for m in pattern.finditer(text):
        out.append(
            {
                "id": m.group(1),
                "char": m.group(2),
                "name": m.group(3),
                "nameLatin": m.group(4),
                "exampleWord": m.group(5),
                "exampleCategory": m.group(6),
            }
        )
    return out


def parse_reading_words() -> list[str]:
    """Extract word list from src/content/reading-words.ts."""
    text = (SRC / "reading-words.ts").read_text(encoding="utf-8")
    pattern = re.compile(r"\{\s*word:\s*'([^']+)'\s*,\s*hint:", re.UNICODE)
    return pattern.findall(text)


def parse_dictation_words() -> list[dict[str, str]]:
    """Extract id/word pairs from src/content/dictation.ts."""
    text = (SRC / "dictation.ts").read_text(encoding="utf-8")
    pattern = re.compile(r"\{\s*id:\s*'([^']+)'\s*,\s*word:\s*'([^']+)'\s*,", re.UNICODE)
    out = []
    for m in pattern.finditer(text):
        out.append({"id": m.group(1), "word": m.group(2)})
    return out


def parse_colors_shapes() -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    """Extract colors and shapes from src/content/colors-shapes.ts."""
    text = (SRC / "colors-shapes.ts").read_text(encoding="utf-8")

    color_pattern = re.compile(
        r"\{\s*id:\s*'([^']+)'\s*,\s*name:\s*'([^']+)'\s*,\s*nameLatin:\s*'([^']+)'\s*,"
        r"\s*hex:\s*'[^']+'\s*,\s*softBg:\s*'[^']+'\s*\}",
        re.UNICODE,
    )
    colors = [
        {"id": m.group(1), "name": m.group(2)}
        for m in color_pattern.finditer(text[: text.index("export interface ShapeDef")])
    ]

    shape_pattern = re.compile(r"\{\s*id:\s*'([^']+)'\s*,\s*name:\s*'([^']+)'\s*,\s*nameLatin:", re.UNICODE)
    shapes_text = text[text.index("export const SHAPES") :]
    shapes = [{"id": m.group(1), "name": m.group(2)} for m in shape_pattern.finditer(shapes_text)]
    return colors, shapes


FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹"


def fa_num(n: int) -> str:
    return "".join(FA_DIGITS[int(d)] for d in str(n))


# ------------------------------------------------------------- inventory


def build_jobs() -> dict[str, str]:
    """Return {audio_id: spoken_text}."""
    jobs: dict[str, str] = {}

    letters = parse_alphabet()
    if len(letters) != 32:
        sys.exit(f"expected 32 letters, parsed {len(letters)} — check alphabet.ts format")
    for l in letters:
        jobs[f"letter-{l['id']}"] = l["name"]
        jobs[f"word-{l['id']}"] = l["exampleWord"]

    words = parse_reading_words()
    if not words:
        sys.exit("no reading words parsed — check reading-words.ts format")
    for i, w in enumerate(words):
        jobs[f"read-{i}"] = w

    # Numbers: 0..100, round hundreds, 1000 (composition happens in the app).
    for n in range(0, 101):
        jobs[f"num-{n}"] = fa_num(n)
    for n in (200, 300, 400, 500, 600, 700, 800, 900, 1000):
        jobs[f"num-{n}"] = fa_num(n)

    # Operators.
    jobs["op-plus"] = "به‌اضافهٔ"
    jobs["op-minus"] = "منهای"
    jobs["op-times"] = "ضرب‌در"
    jobs["op-divided"] = "تقسیم بر"
    jobs["op-equals"] = "مساوی"
    jobs["op-and"] = "و"

    # Question templates.
    jobs["q-howmuch"] = "چند می‌شود؟"
    jobs["prompt-letter-name"] = "نام این حرف چیست؟"
    jobs["prompt-next-letter"] = "بعد از این حرف کدام حرف می‌آید؟"
    jobs["prompt-missing-letter"] = "کدام حرف جای خالی این کلمه را پر می‌کند؟"
    jobs["prompt-count-dots"] = "چند نقطه می‌بینی؟"
    jobs["prompt-choose-sum"] = "حاصل جمع را انتخاب کن"
    jobs["prompt-choose-difference"] = "حاصل تفریق را انتخاب کن"
    jobs["prompt-choose-product"] = "حاصل ضرب را انتخاب کن"
    jobs["prompt-which-bigger"] = "کدام عدد بزرگ‌تر است؟"
    jobs["prompt-listen"] = "گوش کن و حرف را پیدا کن"
    jobs["prompt-dict-listen"] = "گوش کن و کلمه را بساز"

    # Dictation (املا) module — one spoken word per dictation item.
    dictation = parse_dictation_words()
    if len(dictation) < 40:
        sys.exit(f"expected at least 40 dictation words, parsed {len(dictation)} — check dictation.ts format")
    for w in dictation:
        jobs[f"dict-{w['id']}"] = w["word"]

    # Per-letter prompt variants (used by alphabet quiz skills).
    for l in letters:
        jobs[f"prompt-find-letter-{l['id']}"] = f"کدام حرف {l['name']} است؟"
        jobs[f"prompt-first-letter-{l['id']}"] = f"حرف اولِ کلمهٔ {l['exampleWord']} کدام است؟"

    # Colors & shapes module (rang-ha va shkel-ha).
    colors, shapes = parse_colors_shapes()
    if len(colors) != 10:
        sys.exit(f"expected 10 colors, parsed {len(colors)} — check colors-shapes.ts format")
    if len(shapes) != 8:
        sys.exit(f"expected 8 shapes, parsed {len(shapes)} — check colors-shapes.ts format")
    for c in colors:
        jobs[f"color-{c['id']}"] = c["name"]
        jobs[f"prompt-tap-color-{c['id']}"] = f"روی رنگِ {c['name']} بزن"
    for s in shapes:
        jobs[f"shape-{s['id']}"] = s["name"]
        jobs[f"prompt-find-shape-{s['id']}"] = f"شکلِ {s['name']} را پیدا کن"
    jobs["prompt-which-shape-color"] = "کدام شکل، این رنگ را دارد؟"

    # Feedback & UI phrases.
    jobs["fx-praise-1"] = "آفرین!"
    jobs["fx-praise-2"] = "عالی بود!"
    jobs["fx-praise-3"] = "بسیار خوب!"
    jobs["fx-praise-4"] = "همین‌طور ادامه بده!"
    jobs["fx-try-1"] = "اشتباه شد، دوباره تلاش کن."
    jobs["fx-try-2"] = "نزدیک بود! یک بار دیگر."
    jobs["fx-done"] = "آفرین! همه را درست جواب دادی."
    jobs["fx-welcome"] = "سلام! خوش آمدی. آماده‌ی یادگیری هستی؟"
    jobs["fx-great"] = "تو یک ستاره گرفتی!"

    return jobs


# ------------------------------------------------------------- rendering


async def render_one(sem: asyncio.Semaphore, audio_id: str, text: str, out_dir: Path, only_missing: bool) -> tuple[str, str]:
    path = out_dir / f"{audio_id}.mp3"
    if only_missing and path.exists() and path.stat().st_size > 300:
        return audio_id, "ok"
    async with sem:
        for attempt in (1, 2, 3):
            try:
                tts = edge_tts.Communicate(text, VOICE, rate=RATE)
                await tts.save(str(path))
                if path.stat().st_size > 300:
                    return audio_id, "ok"
                # suspiciously small — retry
            except Exception:  # noqa: BLE001
                if attempt == 3:
                    return audio_id, "failed"
                await asyncio.sleep(1.5 * attempt)
    return audio_id, "failed"


async def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = build_jobs()
    only_missing = "--only-missing" in sys.argv
    print(f"Generating {len(jobs)} audio files with voice {VOICE} …")

    sem = asyncio.Semaphore(CONCURRENCY)
    results = await asyncio.gather(
        *(render_one(sem, audio_id, text, OUT, only_missing) for audio_id, text in jobs.items())
    )

    failed = [rid for rid, status in results if status == "failed"]
    ok = len(results) - len(failed)
    total_bytes = sum(p.stat().st_size for p in OUT.glob("*.mp3"))
    print(f"done: {ok} ok, {len(failed)} failed, total {total_bytes / 1_000_000:.2f} MB")

    if failed:
        print("FAILED ids:", ", ".join(sorted(failed)))
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
