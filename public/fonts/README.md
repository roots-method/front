# Fonts

Active fonts are loaded by `next/font/local` in `app/layout.tsx`:

- `instrument-sans/InstrumentSans-Latin-Variable.woff2`: Instrument Sans, normal,
  weights 400–700. Public website and `/cpq`, via `--font-instrument-sans`.
- `inter/Inter-Latin-Variable.woff2`: Inter, normal, weights 100–900.
  CPQ workspace, via `--font-inter`.

These are the same Google Fonts Latin variable assets previously served by Next.js,
now stored in the repository. No Google font requests are needed during builds.
Each font includes its upstream SIL Open Font License in its `OFL.txt` file.
Characters outside the Latin subset use the existing CSS fallback fonts.

Other font directories are retained assets, not active font loaders.
The social-card generator scripts use the repository Instrument Sans file by default.
