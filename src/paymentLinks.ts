export type LinkStatus = 'Active' | 'Partially paid' | 'Paid' | 'Expired'
export type StatusFilter = 'All' | LinkStatus

export interface PaymentLink {
  id: string
  amountPaise: number
  amountPaidPaise: number
  allowPartialPayments: boolean
  minimumFirstPaymentPaise: number | null
  description: string
  email: string
  phone: string
  expiresAt: number | null
  createdAt: number
}

export interface LinkInput {
  amount: string
  description: string
  email: string
  phone: string
  expiry: string
  allowPartialPayments: boolean
  minimumFirstPayment: string
}

export type ValidationErrors = Partial<Record<keyof LinkInput | 'contact', string>>

export type ValidationResult =
  | { valid: true; value: Omit<PaymentLink, 'id' | 'createdAt'> }
  | { valid: false; errors: ValidationErrors }

const MAX_AMOUNT_PAISE = 50_000_000

export function parseAmount(input: string): number | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(input.trim())
  if (!match) return null

  const rupees = match[1].replace(/^0+(?=\d)/, '')
  if (rupees.length > 6) return null

  const paise = Number(rupees) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return paise >= 1 && paise <= MAX_AMOUNT_PAISE ? paise : null
}

export function validateLink(input: LinkInput, now: number): ValidationResult {
  const errors: ValidationErrors = {}
  const amountPaise = parseAmount(input.amount)
  const description = input.description.trim()
  const email = input.email.trim()
  const phone = input.phone.trim()
  const minimumFirstPaymentPaise = input.allowPartialPayments ? parseAmount(input.minimumFirstPayment) : null
  let expiresAt: number | null = null

  if (amountPaise === null) {
    errors.amount = 'Enter an amount from ₹0.01 to ₹5,00,000.00 with up to 2 decimal places.'
  }
  if (input.allowPartialPayments && (
    minimumFirstPaymentPaise === null ||
    (amountPaise !== null && minimumFirstPaymentPaise > amountPaise)
  )) {
    errors.minimumFirstPayment = 'Enter a minimum above ₹0 and no greater than the link amount, with up to 2 decimal places.'
  }
  if (!description) {
    errors.description = 'Enter a description.'
  } else if (input.description.length > 100) {
    errors.description = 'Description must be 100 characters or fewer.'
  }
  if (!email && !phone) {
    errors.contact = 'Enter an email address or phone number.'
  }
  if (email && !/^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/.test(email)) {
    errors.email = 'Enter a valid email address.'
  }
  if (phone) {
    const normalized = phone.replace(/[ -]/g, '')
    if (!/^\+91[6-9]\d{9}$/.test(normalized)) {
      errors.phone = 'Enter a valid 10-digit Indian mobile number.'
    }
  }
  if (input.expiry) {
    expiresAt = new Date(input.expiry).getTime()
    if (!Number.isFinite(expiresAt) || expiresAt <= now) {
      errors.expiry = 'Choose a future expiry date and time.'
    }
  }

  if (amountPaise === null || Object.keys(errors).length > 0) {
    return { valid: false, errors }
  }
  return {
    valid: true,
    value: {
      amountPaise,
      amountPaidPaise: 0,
      allowPartialPayments: input.allowPartialPayments,
      minimumFirstPaymentPaise,
      description,
      email,
      phone,
      expiresAt,
    },
  }
}

export function getLinkStatus(link: PaymentLink, now: number): LinkStatus {
  if (link.amountPaidPaise >= link.amountPaise) return 'Paid'
  if (link.expiresAt !== null && link.expiresAt <= now) return 'Expired'
  if (link.amountPaidPaise > 0) return 'Partially paid'
  return 'Active'
}

export function getAmountDue(link: PaymentLink): number {
  return link.amountPaise - link.amountPaidPaise
}

export type PaymentResult =
  | { valid: true; link: PaymentLink }
  | { valid: false; error: string }

export function recordPayment(link: PaymentLink, input: string, now: number): PaymentResult {
  const status = getLinkStatus(link, now)
  if (status === 'Paid' || status === 'Expired') {
    return { valid: false, error: 'Payments cannot be recorded for paid or expired links.' }
  }
  const amount = parseAmount(input)
  const due = getAmountDue(link)
  if (amount === null || amount > due) {
    return { valid: false, error: `Enter an amount above ₹0 and no greater than ${formatINR(due)}, with up to 2 decimal places.` }
  }
  if (!link.allowPartialPayments && amount !== due) {
    return { valid: false, error: `This link requires full payment of ${formatINR(due)}.` }
  }
  if (link.allowPartialPayments && link.amountPaidPaise === 0) {
    if (link.minimumFirstPaymentPaise === null) {
      return { valid: false, error: 'This link is missing its minimum first payment.' }
    }
    if (amount < link.minimumFirstPaymentPaise) {
      return { valid: false, error: `The first payment must be at least ${formatINR(link.minimumFirstPaymentPaise)}.` }
    }
  }
  return { valid: true, link: { ...link, amountPaidPaise: link.amountPaidPaise + amount } }
}

export function formatINR(amountPaise: number): string {
  const rupees = Math.floor(amountPaise / 100).toLocaleString('en-IN')
  const paise = String(amountPaise % 100).padStart(2, '0')
  return `₹${rupees}.${paise}`
}

export function formatTimestamp(isoString: string): string {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(isoString))
}

export function mockLinks(now: number): PaymentLink[] {
  const day = 24 * 60 * 60 * 1000
  return [
    {
      id: 'mock-active',
      amountPaise: 125_000,
      amountPaidPaise: 0,
      allowPartialPayments: false,
      minimumFirstPaymentPaise: null,
      description: 'Design consultation',
      email: 'alex@example.com',
      phone: '',
      expiresAt: now + 7 * day,
      createdAt: now - day,
    },
    {
      id: 'mock-paid',
      amountPaise: 85_000,
      amountPaidPaise: 85_000,
      allowPartialPayments: false,
      minimumFirstPaymentPaise: null,
      description: 'Monthly subscription',
      email: '',
      phone: '+91 9876543210',
      expiresAt: null,
      createdAt: now - 2 * day,
    },
    {
      id: 'mock-expired',
      amountPaise: 250_000,
      amountPaidPaise: 0,
      allowPartialPayments: false,
      minimumFirstPaymentPaise: null,
      description: 'Project deposit',
      email: 'sam@example.com',
      phone: '',
      expiresAt: now - day,
      createdAt: now - 3 * day,
    },
  ]
}
