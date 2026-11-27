# Payment Links Manager

Vite, React, and TypeScript demo for managing mock payment links. Links and
payment progress are stored in this browser's localStorage, including customer
contact details; no real links or payments are processed. See [SPEC.md](./SPEC.md)
for the requirements.

The [agent chat transcript](./docs/agenttranscript.md) is available in `docs/`.

## Getting started

Use Node.js 24 and run `npm install`, then `npm run dev`.

## Checks

- `npx tsc --noEmit` checks application and component test types.
- `npm test` runs the Vitest unit/component tests once.
- `npm run test:watch` runs Vitest in watch mode.
- `npm run test:e2e` runs Playwright tests against a local Vite server. Install
  Chromium first with `npx playwright install chromium`.
- `npm run lint` runs Oxlint.
- `npm run build` checks all project types and builds the application.

# frontend-assessment-razorpay

## Commit history

| Commit hash | Commit timestamp | Description |
| --- | --- | --- |
| `d6411bf2abd477be023766bd3d382489bb8b2ecb` | `2026-11-27T15:01:18+05:30` | first commit |
| `17df3fa9bf153139fc826ca307408e9ab8bef05c` | `2026-11-27T15:03:14+05:30` | Set up payment links manager project |
| `95d64ffec220c1defae69432f38adee0c9896a71` | `2026-11-27T15:25:32+05:30` | Implement mock payment links manager |
| `b03d1801487c3e21b7e67f12f7a7d9668ff2a442` | `2026-11-27T15:47:04+05:30` | Add partial payments and persistent links |
| `2a996d5a32b107ce8634f24c77713cfac34b620f` | `2026-11-27T15:48:54+05:30` | Verify partial payment boundary cases |
| `b7e8fe3549d68e095e458510d123c674a019538d` | `2026-11-27T15:50:11+05:30` | Document commit history |
| `4832b02e51efd456a4981298fa37b25dbc9b6922` | `2026-11-27T16:05:55+05:30` | Add agent chat transcript |
# frontend-assessment-razorpay
