# Payment Links Manager specification

This frontend uses mock data and manual payment recording. It does not create
real payment links or process payments.

## Requirements and acceptance criteria

### Amount

- An amount is required and must be greater than ₹0 and no more than
  ₹5,00,000.00, with at most two decimal places.
- Store and operate on amounts as integer paise. The valid range is 1 through
  50,000,000 paise inclusive; never use floating-point currency for state or
  calculations.
- Reject missing, zero, negative, over-limit, and more-than-two-decimal inputs
  with a validation message. Accept ₹0.01 and ₹5,00,000.00.
- Track `amountPaidPaise` and derive `amountDuePaise` as `amountPaise -
  amountPaidPaise`, using integer paise.

### Description and contact

- A description is required, must not be empty after trimming, and may contain
  at most 100 characters. Invalid values show a validation message.
- Provide at least one valid contact method: email or phone. Validate any
  contact values supplied and show a validation message for invalid or missing
  contact information. Phone numbers must be 10-digit Indian mobile numbers
  with the required `+91` prefix; spaces or hyphens are permitted. The phone
  field displays a fixed `+91` prefix before the user enters the number.

### Expiry and status

- An expiry is optional. If supplied, it must be in the future; reject past or
  current expiry values with a validation message.
- Links have Active, Partially paid, Paid, or Expired status. Paid is terminal
  when `amountPaidPaise >= amountPaise` and never expires. Otherwise, a link
  whose expiry is reached is Expired, including if partially paid; before
  expiry, a positive paid amount is Partially paid and zero is Active.
  Automatically update statuses as time passes.
- Format paise as Indian rupees with two decimal places. Format expiry
  timestamps using the user's local time zone.
- Provide an All, Active, Partially paid, Paid, or Expired status filter. All
  shows all links; each other filter shows only links with that status.

### Partial payments

- The create form provides an optional Allow partial payments checkbox. When
  checked, Minimum first payment is required, greater than ₹0, no greater than
  the link amount, and limited to two decimal places.
- New links start with `amountPaidPaise` equal to zero.
- Active and Partially paid links provide a Record payment action. Each payment
  must be greater than ₹0, no greater than the amount due, and limited to two
  decimal places.
- When partial payments are enabled, the first payment must be at least the
  minimum first payment. Later payments are subject to the amount-due bound.
- When partial payments are disabled, the payment must equal the full amount
  due. Paid and Expired links cannot receive payments.
- The list displays Paid and Due amounts in INR.

### Persistence

- Persist all links and payment progress in localStorage so they survive
  browser reloads. Surface storage errors to the user.

### Quality

- Models, validation, and state transitions use pure TypeScript; TypeScript
  strict mode is enabled.
- Provide meaningful empty, error, and validation states.
- Support keyboard navigation, appropriate ARIA labels, visible focus states,
  and mobile-responsive layouts.
- Cover partial-payment validation, payment bounds, and expiry precedence with
  unit tests; cover payment persistence across reloads with E2E tests.
