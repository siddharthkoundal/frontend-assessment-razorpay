# Payment Links Manager

Vite, React, and TypeScript demo for managing mock payment links. Data resets on
refresh; no real links or payments are processed. See [SPEC.md](./SPEC.md) for
the requirements.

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
