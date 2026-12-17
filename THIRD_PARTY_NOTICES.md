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
