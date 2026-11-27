# Project instructions

- Keep models, validation, and state transitions in pure TypeScript, separate
  from UI and side effects.
- Store monetary amounts as integer paise. Amounts are required, from ₹0.01
  through ₹5,00,000.00 inclusive, with at most two decimal places.
- Use strict TypeScript. Implement empty, error, and validation states.
- Ensure keyboard accessibility, appropriate ARIA labels, visible focus states,
  and mobile responsiveness.
- Outline a brief plan before coding features.
- Never mark a milestone done until both `npx tsc --noEmit` and `npm test` pass.
- Never automatically commit. Prompt the user to commit after each section or
  milestone.
- Follow the requirements and acceptance criteria in `SPEC.md`.
