# Payment Links Manager specification

This frontend uses mock data in memory and resets on refresh. Marking a link as
paid is a manual demo action; it does not create real links or process payments.

## Requirements and acceptance criteria

### Amount

- An amount is required and must be greater than ₹0 and no more than
  ₹5,00,000.00, with at most two decimal places.
- Store and operate on amounts as integer paise. The valid range is 1 through
  50,000,000 paise inclusive; never use floating-point currency for state or
  calculations.
- Reject missing, zero, negative, over-limit, and more-than-two-decimal inputs
  with a validation message. Accept ₹0.01 and ₹5,00,000.00.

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
- Links have Active, Paid, or Expired status. Paid takes precedence; otherwise a
  link whose expiry is reached is Expired, and a link without a reached expiry
  is Active. Automatically update statuses as time passes.
- Format paise as Indian rupees with two decimal places. Format expiry
  timestamps using the user's local time zone.
- Provide an All, Active, Paid, or Expired status filter. All shows all links;
  each other filter shows only links with that status.

### Quality

- Models, validation, and state transitions use pure TypeScript; TypeScript
  strict mode is enabled.
- Provide meaningful empty, error, and validation states.
- Support keyboard navigation, appropriate ARIA labels, visible focus states,
  and mobile-responsive layouts.
