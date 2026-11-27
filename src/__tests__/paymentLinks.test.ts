import { describe, expect, it } from 'vitest'
import { formatINR, formatTimestamp, getAmountDue, getLinkStatus, parseAmount, recordPayment, validateLink, type LinkInput, type PaymentLink } from '../paymentLinks'

const now = new Date('2030-01-01T12:00:00Z').getTime()
const validInput: LinkInput = {
  amount: '1.23',
  description: 'Invoice',
  email: 'customer@example.com',
  phone: '',
  expiry: '',
  allowPartialPayments: false,
  minimumFirstPayment: '',
}

describe('amount handling', () => {
  it.each([
    ['0.01', 1],
    ['500000.00', 50_000_000],
    ['0001.2', 120],
    ['0', null],
    ['-1', null],
    ['500000.01', null],
    ['1.001', null],
    ['', null],
    ['1e2', null],
    ['999999999999999999999999999999', null],
  ])('parses %s as %s paise', (input, expected) => {
    expect(parseAmount(input)).toBe(expected)
  })

  it('formats integer paise in Indian currency', () => {
    expect(formatINR(50_000_000)).toBe('₹5,00,000.00')
    expect(formatINR(1)).toBe('₹0.01')
  })

  it('formats an ISO timestamp in the local time zone and rejects invalid timestamps', () => {
    const isoString = new Date(2030, 0, 2, 12, 30).toISOString()
    expect(formatTimestamp(isoString)).toMatch(/2 Jan 2030, 12:30/)
    expect(() => formatTimestamp('invalid')).toThrow(RangeError)
  })
})

describe('link validation', () => {
  it('accepts either contact method and a future expiry', () => {
    const result = validateLink({
      ...validInput,
      email: '',
      phone: '+91 98765 43210',
      expiry: '2030-01-02T12:00:00Z',
      description: 'x'.repeat(100),
    }, now)
    expect(result.valid).toBe(true)
    if (result.valid) {
      expect(result.value).toMatchObject({ amountPaise: 123, expiresAt: now + 86_400_000 })
    }
  })

  it('reports all invalid inputs, including both supplied contacts', () => {
    const result = validateLink({
      amount: '0',
      description: 'x'.repeat(101),
      email: 'not-an-email',
      phone: '123',
      expiry: '2030-01-01T12:00:00Z',
      allowPartialPayments: false,
      minimumFirstPayment: '',
    }, now)
    expect(result.valid).toBe(false)
    if (!result.valid) expect(Object.keys(result.errors).sort()).toEqual(['amount', 'description', 'email', 'expiry', 'phone'])
  })

  it('requires a contact and rejects invalid expiry values', () => {
    const result = validateLink({ ...validInput, email: ' ', expiry: 'not-a-date' }, now)
    expect(result.valid).toBe(false)
    if (!result.valid) expect(result.errors).toMatchObject({ contact: expect.any(String), expiry: expect.any(String) })
  })

  it.each(['', '   ', '\t\n'])('rejects a blank description %j', (description) => {
    const result = validateLink({ ...validInput, description }, now)
    expect(result.valid).toBe(false)
    if (!result.valid) expect(result.errors.description).toBe('Enter a description.')
  })

  it.each(['+91 98765 43210', '+91 98765-43210', '+919876543210'])(
    'accepts Indian mobile number %s',
    (phone) => {
      expect(validateLink({ ...validInput, email: '', phone }, now).valid).toBe(true)
    },
  )

  it.each(['9876543210', '+91 1234567890', '+1 212-555-1234', '919876543210', '+91 98765 4321', '+91 98765.43210', '+91 (98765)43210'])(
    'rejects invalid Indian mobile number %s',
    (phone) => {
      const result = validateLink({ ...validInput, phone }, now)
      expect(result.valid).toBe(false)
      if (!result.valid) expect(result.errors.phone).toBeDefined()
    },
  )

  it.each(['a..b@example.com', '.ab@example.com', 'ab.@example.com', 'ab@-example.com', 'ab@example..com'])(
    'rejects malformed email %s',
    (email) => {
      const result = validateLink({ ...validInput, email }, now)
      expect(result.valid).toBe(false)
      if (!result.valid) expect(result.errors.email).toBeDefined()
    },
  )

  it.each(['', '0', '-1', '1.001'])('rejects invalid minimum first payment %j', (minimumFirstPayment) => {
    const result = validateLink({ ...validInput, allowPartialPayments: true, minimumFirstPayment }, now)
    expect(result.valid).toBe(false)
    if (!result.valid) expect(result.errors.minimumFirstPayment).toBeDefined()
  })

  it('rejects a minimum first payment greater than the link amount', () => {
    const result = validateLink({ ...validInput, allowPartialPayments: true, minimumFirstPayment: '1.24' }, now)
    expect(result.valid).toBe(false)
    if (!result.valid) expect(result.errors.minimumFirstPayment).toBeDefined()
  })

  it('accepts a minimum equal to the full amount and ignores it when partial payments are disabled', () => {
    const partial = validateLink({ ...validInput, allowPartialPayments: true, minimumFirstPayment: '1.23' }, now)
    expect(partial.valid).toBe(true)
    if (partial.valid) expect(partial.value).toMatchObject({ amountPaidPaise: 0, minimumFirstPaymentPaise: 123 })
    const fullOnly = validateLink({ ...validInput, minimumFirstPayment: 'invalid' }, now)
    expect(fullOnly.valid).toBe(true)
    if (fullOnly.valid) expect(fullOnly.value.minimumFirstPaymentPaise).toBeNull()
  })
})

describe('status transitions', () => {
  const link: PaymentLink = {
    id: 'one',
    amountPaise: 1000,
    amountPaidPaise: 0,
    allowPartialPayments: true,
    minimumFirstPaymentPaise: 300,
    description: 'Invoice',
    email: 'a@example.com',
    phone: '',
    expiresAt: now,
    createdAt: now - 1000,
  }

  it('gives paid precedence over expiry and expiry precedence over partial payment', () => {
    expect(getLinkStatus(link, now - 1)).toBe('Active')
    expect(getLinkStatus({ ...link, amountPaidPaise: 300 }, now - 1)).toBe('Partially paid')
    expect(getLinkStatus({ ...link, amountPaidPaise: 300 }, now)).toBe('Expired')
    expect(getLinkStatus({ ...link, amountPaidPaise: 1000 }, now)).toBe('Paid')
    expect(getLinkStatus({ ...link, amountPaidPaise: 1001 }, now)).toBe('Paid')
  })

  it('keeps paid links paid after expiry and expires active and partially paid links at the deadline', () => {
    expect(getLinkStatus({ ...link, amountPaidPaise: 1000, expiresAt: now - 1 }, now)).toBe('Paid')
    for (const expiresAt of [now, now - 1]) {
      expect(getLinkStatus({ ...link, amountPaidPaise: 0, expiresAt }, now)).toBe('Expired')
      expect(getLinkStatus({ ...link, amountPaidPaise: 300, expiresAt }, now)).toBe('Expired')
    }
  })

  it('rejects a payment greater than the amount due', () => {
    const partiallyPaid = { ...link, amountPaidPaise: 300 }
    expect(getAmountDue(partiallyPaid)).toBe(700)
    expect(recordPayment(partiallyPaid, '7.01', now - 1)).toMatchObject({
      valid: false,
      error: expect.stringContaining('no greater than ₹7.00'),
    })
  })

  it('adds ₹0.10 and ₹0.20 as exactly 30 paise', () => {
    const smallLink = { ...link, amountPaise: 30, minimumFirstPaymentPaise: 10, expiresAt: null }
    const first = recordPayment(smallLink, '0.10', now)
    expect(first.valid).toBe(true)
    if (!first.valid) return
    expect(first.link.amountPaidPaise).toBe(10)

    const second = recordPayment(first.link, '0.20', now)
    expect(second.valid).toBe(true)
    if (!second.valid) return
    expect(second.link.amountPaidPaise).toBe(30)
    expect(formatINR(second.link.amountPaidPaise)).toBe('₹0.30')
    expect(getAmountDue(second.link)).toBe(0)
    expect(getLinkStatus(second.link, now)).toBe('Paid')
  })

  it('enforces the minimum first payment and allows smaller later payments up to the due amount', () => {
    expect(recordPayment(link, '2.99', now - 1)).toMatchObject({ valid: false, error: expect.stringContaining('first payment') })
    const first = recordPayment(link, '3.00', now - 1)
    expect(first.valid).toBe(true)
    if (!first.valid) return
    expect(getAmountDue(first.link)).toBe(700)
    const second = recordPayment(first.link, '0.01', now - 1)
    expect(second.valid).toBe(true)
    if (second.valid) expect(second.link.amountPaidPaise).toBe(301)
    expect(recordPayment(first.link, '7.01', now - 1).valid).toBe(false)
    const final = recordPayment(first.link, '7.00', now - 1)
    expect(final.valid).toBe(true)
    if (final.valid) {
      expect(getAmountDue(final.link)).toBe(0)
      expect(getLinkStatus(final.link, now)).toBe('Paid')
      expect(recordPayment(final.link, '0.01', now).valid).toBe(false)
    }
  })

  it('rejects invalid, expired, and non-full payments when partial payments are disabled', () => {
    const fullOnly = { ...link, allowPartialPayments: false, minimumFirstPaymentPaise: null }
    for (const amount of ['', '0', '-1', '0.001', '10.01', '9.99']) {
      expect(recordPayment(fullOnly, amount, now - 1).valid).toBe(false)
    }
    expect(recordPayment(fullOnly, '10.00', now - 1).valid).toBe(true)
    expect(recordPayment(link, '3.00', now).valid).toBe(false)
  })
})
