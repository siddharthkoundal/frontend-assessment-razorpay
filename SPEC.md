# Payment Links Manager specification

This document describes future product behavior. The initial project setup does
not implement these features.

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

- A description may contain at most 100 characters; longer values are rejected
  with a validation message.
- Provide at least one valid contact method: email or phone. Validate any
  contact values supplied and show a validation message for invalid or missing
  contact information.

### Expiry and status

- An expiry is optional. If supplied, it must be in the future; reject past or
  current expiry values with a validation message.
- Links have Active, Paid, or Expired status. Automatically check for expiry so
  an unpaid Active link becomes Expired when its expiry is reached; a Paid link
  remains Paid.
- Provide an All, Active, Paid, or Expired status filter. All shows all links;
  each other filter shows only links with that status.

### Quality

- Models, validation, and state transitions use pure TypeScript; TypeScript
  strict mode is enabled.
- Provide meaningful empty, error, and validation states.
- Support keyboard navigation, appropriate ARIA labels, visible focus states,
  and mobile-responsive layouts.
