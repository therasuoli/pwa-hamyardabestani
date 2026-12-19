# Third-party notices — Hamyar Dabestani

This project is MIT-licensed. It bundles the following third-party software and assets; all
licenses permit redistribution. This file is generated from the dependency list in
`package.json` and the design documents in `docs/LICENSE_COMPATIBILITY.md`.

## Runtime dependencies

| Package | License | Homepage |
|---|---|---|
| react, react-dom | MIT | https://react.dev |
| react-router-dom | MIT | https://reactrouter.com |
| dexie, dexie-react-hooks | Apache-2.0 | https://dexie.org |
| zustand | MIT | https://github.com/pmndrs/zustand |
| zod | MIT | https://zod.dev |
| vazirmatn (font family, WOFF2) | SIL Open Font License 1.1 | https://github.com/rastikerdar/vazirmatn |
| onnxruntime-web | MIT | https://github.com/microsoft/onnxruntime |

## Free & open-source AI stack (v1.3.0)

Since v1.3.0 the app's AI features run entirely on free, open-source
components — there is no paid provider and no account requirement anywhere
in the codebase (the previous Puter.js integration was fully removed).

- **Piper voice engine** (`src/services/piper.ts`): the browser engine of
  [Piper](https://github.com/rhasspy/piper) (MIT). The WASM phonemizer glue,
  `piper_phonemize.wasm` and `piper_phonemize.data` (espeak-ng data) are
  fetched at runtime from [DavidCks/piper-wasm](https://github.com/DavidCks/piper-wasm)
  (MIT) and cached; `onnxruntime-web` (MIT, npm dependency) runs the voice
  model locally. Nothing is bundled from these projects — they are loaded
  from CDNs only when the parent opts in, and attributed here.
- **Mana-Persian-Piper voice** (MIT, ~۶۳MB, downloaded once into the Cache
  API): https://huggingface.co/MahtaFetrat/Mana-Persian-Piper — a Piper
  checkpoint fine-tuned on the Mana-TTS Persian dataset by Mahta Fetrat.
- **Pollinations** (https://pollinations.ai — open-source AI platform):
  serves the tutor chat via the free anonymous `openai-fast` model
  (https://github.com/pollinations/pollinations). No key is required; an
  optional free key from https://enter.pollinations.ai (stored on-device
  only) lifts the anonymous rate limit. Only typed question text is sent.

### Investigated and intentionally NOT used

- **NVIDIA NIM / Nemotron open models** (build.nvidia.com): genuinely free
  (40 RPM, no token billing) and open-weight, but the API sends no CORS
  headers, so a static GitHub Pages app cannot call it from the browser
  (verified by test). Documented as the reason it is not wired in; a
  future option behind a tiny proxy.
- **Microsoft Edge TTS neural voices** (fa-IR-Dilara/Farid): free but
  unofficial; the WebSocket endpoint now rejects connections (HTTP 403,
  verified by test), so it is not a dependable dependency. The bundled
  MP3 assets in `public/audio/` were generated with it at development
  time (see below) and remain unaffected.

### Vazirmatn font

Copyright (c) Saber Rastikerdar. Licensed under the SIL Open Font License 1.1
(https://openfontlicense.org). The font files are bundled unmodified for
rendering Persian text. The font may not be sold by itself.

## Development dependencies (not shipped to users)

TypeScript (Apache-2.0), Vite & plugins (MIT), Tailwind CSS (MIT),
Vitest (MIT), @testing-library/* (MIT), jsdom (MIT), fake-indexeddb (Apache-2.0).

## Bundled audio assets (`public/audio/*.mp3`)

The 278 Persian speech clips were generated at development time with a neural
Persian TTS voice (fa-IR-DilaraNeural) via the `edge-tts` tool
(https://github.com/rany2/edge-tts, MIT). They are original recordings
produced for this project from its own content (`src/content/`), contain no
third-party copyrighted material, and are distributed with the project under
its MIT license. Regenerate them with:

```
pip install edge-tts
python scripts/generate-audio.py
```

## Data originality

- The Persian alphabet dataset, handwriting stroke paths, reading words and
  question generators in `src/content/` and `src/core/generators/` are original
  to this project (clean-room; see docs/REPOSITORY_RESEARCH.md).
- No code was copied from GPL-licensed or unlicensed projects.
