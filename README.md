<div dir="rtl" lang="fa">

# همیار دبستانی 📚

[![CI](https://github.com/therasuoli/pwa-hamyardabestani/actions/workflows/ci.yml/badge.svg)](https://github.com/therasuoli/pwa-hamyardabestani/actions/workflows/ci.yml)
[![Deploy](https://github.com/therasuoli/pwa-hamyardabestani/actions/workflows/deploy.yml/badge.svg)](https://github.com/therasuoli/pwa-hamyardabestani/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

**Free, open-source, fully offline educational web app for Iranian elementary students (grades 1–6).**
مکمل کمک آموزشی در منزل پایه اول تا ششم دبستان . — a supplementary at-home learning aid for grades 1–6.

**توسعه‌دهنده / Developer: هادی رسولی (Hadi Rasouli)**

> هشدار : این وب اپلیکیشن،کمک آموزشی جهت کمک به مربیان و والدین می‌باشد . جایگزین تحصیل حضوری در مدارس نیست . — This web application is an educational aid for teachers and parents; it is not a replacement for in-person schooling.

> 📖 این سند انگلیسی است؛ نسخه کامل فارسی: [README.fa.md](README.fa.md)

## Features

- **Persian Alphabet** — all 32 letters, the four positional forms (with ZWJ), sample words, and a 10-question quiz with 5 question types
- **Persian audio & speech (v0.2, extended in v0.4)** — offline bundled Persian audio: 365 MP3 clips covering every letter name, sample word, reading word, dictation word, numbers 0–100 + hundreds + ۱۰۰۰, quiz prompt templates and encouragement phrases; spoken quiz questions with replay button (`scripts/generate-audio.py` regenerates the set)
- **Mathematics (grades 1–6)** — per-grade question generation: counting and sums within 10 (grade 1) up to two-digit × two-digit multiplication and division with two-digit divisors (grade 6), plus a tap-to-hear «اعداد را بشناس» number explorer
- **Dictation / املا (v0.4)** — interactive «listen and build» spelling: 48 hand-authored words (8 per grade), each spoken in Persian; the child assembles the word from letter tiles with 2 hidden confusable-letter distractors (ب/پ، س/ص …), wrong builds shake and reset, correct builds get spoken praise
- **Handwriting Studio (v0.6)** — the dashed guide is now the letter's REAL Vazirmatn outline (generated from the font file by `scripts/generate-handwriting.py`), so the schematic finally matches the letters exactly; accuracy = share of ink INSIDE the outline (kid-kind edge grace, dot taps required, minimum ink): all 32 letters + a digit studio (۰ تا ۹) that speaks each number; letter dots (ب پ ت ث …) show guide rings
- **AI tutor / استاد هوشمند (v0.6, optional online layer)** — kid-safe Persian Q&A and fresh dictation words per grade via free Puter AI (`puter.ai.chat`); every model reply is strictly validated (zod) and any failure falls back to the bundled offline content. Only typed question text ever leaves the device; the rest of the app remains 100% offline-first
- **Reading (v0.5)** — find-the-missing-letter word builder with helpful hints, plus a 40-word practice list (first 16 with bundled audio)
- **Games** — new listening game («گوش کن و پیدا کن»), memory match and a timed counting game, all with sound feedback
- **Colors & shapes (v0.3)** — 10 colors and 8 shapes with spoken Persian names, plus a three-skill quiz rendered with visual swatch/SVG options
- **Adaptive learning engine** — deterministic mastery scoring (0–100) + spaced-repetition scheduling (SM-2 inspired)
- **Multi-student profiles** — with an optional parent PIN (hashed with SHA-256, never stored in plaintext)
- **Parent dashboard** — per-module accuracy, star totals, JSON backup/restore
- **Offline-first PWA** — installable, bundled Vazirmatn font, MP3 audio cached on demand (CacheFirst) and pre-warmed in the background by the service worker, with an in-app "new version ready" update banner, everything stored locally in IndexedDB
- **RTL, Persian-first UI** — Persian digits everywhere, kid-friendly gradient design, sound settings (effects / voice / volume)

## Live app

After the first successful deploy:
`https://therasuoli.github.io/pwa-hamyardabestani/`

## Tech stack

React 18 · TypeScript (strict) · Vite · Tailwind CSS · Dexie (IndexedDB) · Zustand · Zod · vite-plugin-pwa · Vitest + Testing Library

## Quickstart

```bash
npm install
npm run dev        # http://localhost:5173/pwa-hamyardabestani/
npm test           # unit + integration tests
npm run build      # typecheck + production build (dist/)
```

## Repository layout

```
src/
├── components/   AppShell, QuizRunner, TraceCanvas, ui/*
├── core/         learning-engine, srs, scoring, generators/*
├── content/      alphabet (32 letters), handwriting strokes, reading words
├── services/     Dexie database + export/import
├── modules/      one folder per learning module
├── utils/        persian text, seeded RNG, crypto, trace geometry
└── test/         integration tests (fake-indexeddb)
docs/             PRD, architecture, research, license, test strategy, roadmap
```

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) (English) — PRs welcome. License: [MIT](LICENSE) · third-party notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) · design docs in [`docs/`](docs).

</div>
