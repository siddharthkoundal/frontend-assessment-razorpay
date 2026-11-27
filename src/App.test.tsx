import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App'

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('shows validation errors and creates a link with an email contact', async () => {
  const user = userEvent.setup()
  render(<App />)

  await user.click(screen.getByRole('button', { name: /create payment link/i }))
  expect(screen.getByRole('alert')).toHaveTextContent('Please review')
  expect(screen.getByText('Enter an email address or phone number.')).toBeInTheDocument()
  expect(screen.getByText('Enter a description.')).toBeInTheDocument()
  expect(screen.getByLabelText(/description/i)).toBeRequired()
  expect(screen.getByLabelText(/amount/i)).toHaveAttribute('aria-invalid', 'true')

  await user.type(screen.getByLabelText(/amount/i), '500000.00')
  await user.type(screen.getByLabelText(/description/i), 'New order')
  await user.type(screen.getByLabelText(/email address/i), 'buyer@example.com')
  await user.click(screen.getByRole('button', { name: /create payment link/i }))

  expect(screen.getByText('Mock payment link created.')).toBeInTheDocument()
  const card = screen.getByRole('heading', { name: 'New order' }).closest('li')
  expect(card).not.toBeNull()
  if (card) {
    expect(within(card).getByText('₹5,00,000.00')).toBeInTheDocument()
    expect(within(card).getByText('Active')).toBeInTheDocument()
  }
})

test('shows a fixed country code and saves it with the entered phone number', async () => {
  const user = userEvent.setup()
  render(<App />)
  const phone = screen.getByLabelText(/phone number/i)
  expect(phone).toHaveValue('')
  expect(screen.getByText('+91')).toBeVisible()
  expect(phone).toHaveAccessibleDescription('Country code +91 is fixed. Enter a 10-digit Indian mobile number.')

  await user.type(screen.getByLabelText(/amount/i), '10')
  await user.type(screen.getByLabelText(/description/i), 'Phone order')
  await user.type(phone, '98765-43210')
  expect(phone).toHaveValue('98765-43210')
  await user.click(screen.getByRole('button', { name: /create payment link/i }))
  expect(screen.getByRole('heading', { name: 'Phone order' })).toBeInTheDocument()
  expect(screen.getByText('+91 98765-43210')).toBeInTheDocument()
  expect(phone).toHaveValue('')
})

test('filters links, records a full payment, and shows empty filters', async () => {
  const user = userEvent.setup()
  render(<App />)

  await user.click(screen.getByRole('button', { name: /record payment for design consultation/i }))
  expect(screen.getByLabelText(/payment amount for design consultation/i)).toHaveValue('1250.00')
  await user.click(screen.getByRole('button', { name: /save payment/i }))
  expect(screen.getByText('Mock payment recorded.')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /all payment links/i })).toHaveFocus()
  await user.click(screen.getByRole('button', { name: /^active/i }))
  expect(screen.getByText('No active payment links yet')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /^paid/i }))
  expect(screen.getByRole('heading', { name: 'Design consultation' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /record payment for design consultation/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Project deposit' })).not.toBeInTheDocument()
})

test('automatically expires an active link and leaves paid links paid', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2030-01-01T00:00:00Z'))
  render(<App />)

  act(() => {
    vi.setSystemTime(new Date('2030-01-08T00:00:00Z'))
    vi.advanceTimersByTime(1000)
  })
  fireEvent.click(screen.getByRole('button', { name: /^expired/i }))
  expect(screen.getByRole('heading', { name: 'Design consultation' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /record payment for design consultation/i })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /^paid/i }))
  expect(screen.getByRole('heading', { name: 'Monthly subscription' })).toBeInTheDocument()
})

test('validates partial payments and preserves progress across remounts', async () => {
  const user = userEvent.setup()
  const { unmount } = render(<App />)
  await user.type(screen.getByLabelText(/amount/i), '100')
  await user.type(screen.getByLabelText(/description/i), 'Partial order')
  await user.type(screen.getByLabelText(/email address/i), 'buyer@example.com')
  await user.click(screen.getByLabelText(/allow partial payments/i))
  await user.click(screen.getByRole('button', { name: /create payment link/i }))
  expect(screen.getByText(/enter a minimum above/i)).toBeInTheDocument()
  await user.type(screen.getByLabelText(/minimum first payment/i), '30')
  await user.click(screen.getByRole('button', { name: /create payment link/i }))

  await user.click(screen.getByRole('button', { name: /record payment for partial order/i }))
  await user.type(screen.getByLabelText(/payment amount for partial order/i), '29')
  await user.click(screen.getByRole('button', { name: /save payment/i }))
  expect(screen.getByText(/first payment must be at least/i)).toBeInTheDocument()
  await user.clear(screen.getByLabelText(/payment amount for partial order/i))
  await user.type(screen.getByLabelText(/payment amount for partial order/i), '30')
  await user.click(screen.getByRole('button', { name: /save payment/i }))
  unmount()

  render(<App />)
  const card = screen.getByRole('heading', { name: 'Partial order' }).closest('li')
  expect(card).not.toBeNull()
  if (card) {
    expect(within(card).getByText('Partially paid')).toBeInTheDocument()
    expect(within(card).getByText(/Paid ₹30.00/)).toHaveTextContent('Due ₹70.00')
  }
  await user.click(screen.getByRole('button', { name: /^partially paid/i }))
  expect(screen.getByRole('heading', { name: 'Partial order' })).toBeInTheDocument()
})

test('shows storage failures without overwriting existing data or pretending to save', async () => {
  localStorage.setItem('payment-links-manager:v1', 'invalid')
  const { unmount } = render(<App />)
  expect(screen.getByRole('alert')).toHaveTextContent('Unable to load saved payment links')
  expect(localStorage.getItem('payment-links-manager:v1')).toBe('invalid')
  unmount()

  localStorage.clear()
  const user = userEvent.setup()
  render(<App />)
  const before = localStorage.getItem('payment-links-manager:v1')
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage full') })
  await user.type(screen.getByLabelText(/amount/i), '10')
  await user.type(screen.getByLabelText(/description/i), 'Not saved')
  await user.type(screen.getByLabelText(/email address/i), 'buyer@example.com')
  await user.click(screen.getByRole('button', { name: /create payment link/i }))
  expect(screen.getByRole('alert')).toHaveTextContent('Unable to save changes')
  expect(screen.queryByRole('heading', { name: 'Not saved' })).not.toBeInTheDocument()
  expect(localStorage.getItem('payment-links-manager:v1')).toBe(before)
})

test('does not record a payment when storage fails', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByRole('button', { name: /record payment for design consultation/i }))
  const before = localStorage.getItem('payment-links-manager:v1')
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage full') })
  await user.click(screen.getByRole('button', { name: /save payment/i }))
  expect(screen.getByRole('alert')).toHaveTextContent('Unable to save changes')
  expect(screen.queryByText('Mock payment recorded.')).not.toBeInTheDocument()
  const card = screen.getByRole('heading', { name: 'Design consultation' }).closest('li')
  expect(card).not.toBeNull()
  if (card) expect(within(card).getByText(/Paid ₹0.00/)).toHaveTextContent('Due ₹1,250.00')
  expect(localStorage.getItem('payment-links-manager:v1')).toBe(before)
})
