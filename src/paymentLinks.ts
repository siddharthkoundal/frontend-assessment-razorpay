export type LinkStatus = 'Active' | 'Paid' | 'Expired'
export type StatusFilter = 'All' | LinkStatus

export interface PaymentLink {
  id: string
  amountPaise: number
  description: string
  email: string
  phone: string
  expiresAt: number | null
  status: LinkStatus
  createdAt: number
}

export interface LinkInput {
  amount: string
  description: string
  email: string
  phone: string
  expiry: string
}

export type ValidationErrors = Partial<Record<keyof LinkInput | 'contact', string>>

export type ValidationResult =
  | { valid: true; value: Omit<PaymentLink, 'id' | 'status' | 'createdAt'> }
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
  let expiresAt: number | null = null

  if (amountPaise === null) {
    errors.amount = 'Enter an amount from ₹0.01 to ₹5,00,000.00 with up to 2 decimal places.'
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
    value: { amountPaise, description, email, phone, expiresAt },
  }
}

export function getLinkStatus(link: PaymentLink, now: number): LinkStatus {
  if (link.status === 'Paid') return 'Paid'
  if (link.expiresAt !== null && link.expiresAt <= now) return 'Expired'
  return 'Active'
}

export function refreshStatuses(links: PaymentLink[], now: number): PaymentLink[] {
  let changed = false
  const updated = links.map((link) => {
    const status = getLinkStatus(link, now)
    if (status !== link.status) {
      changed = true
      return { ...link, status }
    }
    return link
  })
  return changed ? updated : links
}

export function markPaid(links: PaymentLink[], id: string, now: number): PaymentLink[] {
  const current = refreshStatuses(links, now)
  return current.map((link) =>
    link.id === id && link.status === 'Active' ? { ...link, status: 'Paid' } : link,
  )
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
      description: 'Design consultation',
      email: 'alex@example.com',
      phone: '',
      expiresAt: now + 7 * day,
      status: 'Active',
      createdAt: now - day,
    },
    {
      id: 'mock-paid',
      amountPaise: 85_000,
      description: 'Monthly subscription',
      email: '',
      phone: '+91 9876543210',
      expiresAt: null,
      status: 'Paid',
      createdAt: now - 2 * day,
    },
    {
      id: 'mock-expired',
      amountPaise: 250_000,
      description: 'Project deposit',
      email: 'sam@example.com',
      phone: '',
      expiresAt: now - day,
      status: 'Expired',
      createdAt: now - 3 * day,
    },
  ]
}
