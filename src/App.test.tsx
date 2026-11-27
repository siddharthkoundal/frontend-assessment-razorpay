import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'

afterEach(() => {
  vi.useRealTimers()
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

test('filters links, marks an active link paid, and shows empty filters', async () => {
  const user = userEvent.setup()
  render(<App />)

  await user.click(screen.getByRole('button', { name: /mark design consultation as paid/i }))
  expect(screen.getByText('Mock payment link marked as paid.')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /all payment links/i })).toHaveFocus()
  await user.click(screen.getByRole('button', { name: /^active/i }))
  expect(screen.getByText('No active payment links yet')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /^paid/i }))
  expect(screen.getByRole('heading', { name: 'Design consultation' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /mark design consultation as paid/i })).not.toBeInTheDocument()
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
  expect(screen.queryByRole('button', { name: /mark design consultation as paid/i })).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /^paid/i }))
  expect(screen.getByRole('heading', { name: 'Monthly subscription' })).toBeInTheDocument()
})
