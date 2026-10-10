# Mafia Rating

Google Apps Script project configured for TypeScript development.

## Balancing information

Use **Mafia Rating → Write balancing information** and paste one Google Sheets URL per line.
All DATA tabs are loaded; repeated spreadsheet links are counted once.
Each run creates a numbered **Balancing information** sheet, with stacked tables in A–J
(approximately 1,368 pixels wide), content-specific column widths, and visible cell borders.

The report includes an all-compositions summary, groups by non-Civilian role presence (regardless of
player count or role quantities), and groups by exact role counts. Each uses the same team outcomes,
role and team reward distributions, Civilian reward gaps, and data quality issues with source locations.
The report analyzes recorded scores only. Invalid games are excluded, while unknown outcomes are
retained only for unconditional points analysis. Historical rule versions, missing roster members,
and alternative point configurations cannot be reliably reconstructed from DATA alone.

Each run also creates a matching numbered **Balancing plots** sheet with outcome charts,
point distributions, Civilian reward comparisons, composition heatmaps, and numeric chart sources.

See [the balancing research](BALANCING_RESEARCH.md) for metric definitions and future analysis options.

## Scripts

- `npm run typecheck` checks TypeScript without emitting files.
- `npm run build` compiles `src/**/*.ts` into `dist/` and copies `appsscript.json`.
- `npm run watch` runs TypeScript in watch mode.
- `npm run push` builds and pushes `dist/` with `clasp`.

## Layout

- `src/` contains TypeScript source files.
- `src/data/` contains domain models, parsing, and calculation logic.
- `src/gateway/` contains Google Sheets communication code.
- `src/presentation/` contains Apps Script UI/controller code.
- `dist/` is generated build output used by clasp.
- `appsscript.json` is the source Apps Script manifest.
