# Mafia Rating

Google Apps Script project configured for TypeScript development.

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
