import { mockLinks, type PaymentLink } from './paymentLinks'

const STORAGE_KEY = 'payment-links-manager:v1'

function isPaymentLink(value: unknown): value is PaymentLink {
  if (typeof value !== 'object' || value === null) return false
  const link = value as Record<string, unknown>
  if (
    typeof link.id !== 'string' || !link.id ||
    typeof link.amountPaise !== 'number' || !Number.isSafeInteger(link.amountPaise) ||
    link.amountPaise < 1 || link.amountPaise > 50_000_000 ||
    typeof link.amountPaidPaise !== 'number' || !Number.isSafeInteger(link.amountPaidPaise) ||
    link.amountPaidPaise < 0 || link.amountPaidPaise > link.amountPaise ||
    typeof link.allowPartialPayments !== 'boolean' ||
    typeof link.description !== 'string' || !link.description.trim() || link.description.length > 100 ||
    typeof link.email !== 'string' || typeof link.phone !== 'string' || (!link.email && !link.phone) ||
    typeof link.createdAt !== 'number' || !Number.isFinite(new Date(link.createdAt).getTime()) ||
    (link.expiresAt !== null && (typeof link.expiresAt !== 'number' || !Number.isFinite(new Date(link.expiresAt).getTime())))
  ) return false

  if (link.allowPartialPayments) {
    return typeof link.minimumFirstPaymentPaise === 'number' &&
      Number.isSafeInteger(link.minimumFirstPaymentPaise) &&
      link.minimumFirstPaymentPaise > 0 && link.minimumFirstPaymentPaise <= link.amountPaise
  }
  return link.minimumFirstPaymentPaise === null
}

export function saveLinks(links: PaymentLink[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(links))
}

export function loadLinks(now: number): PaymentLink[] {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === null) {
    const links = mockLinks(now)
    saveLinks(links)
    return links
  }
  const parsed: unknown = JSON.parse(stored)
  if (!Array.isArray(parsed) || !parsed.every(isPaymentLink) ||
      new Set(parsed.map((link) => link.id)).size !== parsed.length) {
    throw new Error('Stored payment links are invalid.')
  }
  return parsed
}
