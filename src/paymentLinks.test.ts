import { describe, expect, it } from 'vitest'
import { formatINR, formatTimestamp, getLinkStatus, markPaid, parseAmount, refreshStatuses, validateLink, type LinkInput, type PaymentLink } from './paymentLinks'

const now = new Date('2030-01-01T12:00:00Z').getTime()
const validInput: LinkInput = {
  amount: '1.23',
  description: 'Invoice',
  email: 'customer@example.com',
  phone: '',
  expiry: '',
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
})

describe('status transitions', () => {
  const link: PaymentLink = {
    id: 'one',
    amountPaise: 100,
    description: '',
    email: 'a@example.com',
    phone: '',
    expiresAt: now,
    status: 'Active',
    createdAt: now - 1000,
  }

  it('expires active links at the deadline but never changes paid links', () => {
    const paid = { ...link, id: 'paid', status: 'Paid' as const }
    expect(refreshStatuses([link, paid], now).map((item) => item.status)).toEqual(['Expired', 'Paid'])
    expect(refreshStatuses([link], now - 1)[0].status).toBe('Active')
  })

  it('derives unpaid statuses from expiry even if the stored status is expired', () => {
    const expired = { ...link, status: 'Expired' as const }
    expect(getLinkStatus({ ...expired, expiresAt: null }, now)).toBe('Active')
    expect(getLinkStatus({ ...expired, expiresAt: now + 1 }, now)).toBe('Active')
    expect(getLinkStatus(expired, now)).toBe('Expired')
    expect(getLinkStatus({ ...expired, status: 'Paid' }, now)).toBe('Paid')
    expect(refreshStatuses([{ ...expired, expiresAt: null }], now)[0].status).toBe('Active')
  })

  it('marks only a still-active link paid and checks expiry first', () => {
    expect(markPaid([link], 'one', now - 1)[0].status).toBe('Paid')
    expect(markPaid([link], 'one', now)[0].status).toBe('Expired')
    expect(markPaid([{ ...link, status: 'Expired' }], 'one', now)[0].status).toBe('Expired')
  })
})
