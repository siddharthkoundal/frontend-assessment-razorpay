import { useEffect, useRef, useState } from 'react'
import {
  formatINR,
  formatTimestamp,
  getAmountDue,
  getLinkStatus,
  recordPayment,
  validateLink,
  type LinkInput,
  type PaymentLink,
  type StatusFilter,
  type ValidationErrors,
} from './paymentLinks'
import { loadLinks, saveLinks } from './storage'
import './App.css'

const emptyInput: LinkInput = {
  amount: '',
  description: '',
  email: '',
  phone: '',
  expiry: '',
  allowPartialPayments: false,
  minimumFirstPayment: '',
}
const filters: StatusFilter[] = ['All', 'Active', 'Partially paid', 'Paid', 'Expired']

function App() {
  const [links, setLinks] = useState<PaymentLink[] | null>(null)
  const [storageError, setStorageError] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const [filter, setFilter] = useState<StatusFilter>('All')
  const [input, setInput] = useState<LinkInput>(emptyInput)
  const [errors, setErrors] = useState<ValidationErrors>({})
  const [message, setMessage] = useState('')
  const [paymentId, setPaymentId] = useState<string | null>(null)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentError, setPaymentError] = useState('')
  const linksHeading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    try {
      // oxlint-disable-next-line react/set-state-in-effect -- Load browser storage after mount, not during render.
      setLinks(loadLinks(Date.now()))
      setStorageError('')
    } catch {
      setStorageError('Unable to load saved payment links. Check your browser storage and reload; existing data has not been overwritten.')
    }
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  function updateInput(field: Exclude<keyof LinkInput, 'allowPartialPayments'>, value: string) {
    setInput((current) => ({ ...current, [field]: value }))
    setErrors((current) => {
      const next = { ...current }
      delete next[field]
      if (field === 'email' || field === 'phone') delete next.contact
      return next
    })
    setMessage('')
  }

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (links === null) return
    // oxlint-disable-next-line react/purity -- This runs in the submit handler.
    const now = Date.now()
    const phone = input.phone.trim()
    const result = validateLink({ ...input, phone: phone ? `+91 ${phone}` : '' }, now)
    if (!result.valid) {
      setErrors(result.errors)
      setMessage('')
      return
    }

    let sequence = 0
    while (links.some((link) => link.id === `new-${now}-${sequence}`)) sequence++
    const newLink = { ...result.value, id: `new-${now}-${sequence}`, createdAt: now }
    if (!persistLinks([newLink, ...links])) return
    setInput(emptyInput)
    setErrors({})
    setFilter('All')
    setMessage('Mock payment link created.')
  }

  function persistLinks(updated: PaymentLink[]): boolean {
    try {
      saveLinks(updated)
      setLinks(updated)
      setStorageError('')
      return true
    } catch {
      setStorageError('Unable to save changes to browser storage. Nothing was changed; check storage availability and try again.')
      return false
    }
  }

  function startPayment(link: PaymentLink) {
    const due = getAmountDue(link)
    setPaymentId(link.id)
    setPaymentAmount(link.allowPartialPayments ? '' : `${Math.floor(due / 100)}.${String(due % 100).padStart(2, '0')}`)
    setPaymentError('')
    setMessage('')
  }

  function handlePayment(event: React.SubmitEvent<HTMLFormElement>, link: PaymentLink) {
    event.preventDefault()
    if (links === null) return
    const result = recordPayment(link, paymentAmount, Date.now())
    if (!result.valid) {
      setPaymentError(result.error)
      return
    }
    if (!persistLinks(links.map((item) => item.id === link.id ? result.link : item))) return
    setPaymentId(null)
    setPaymentError('')
    setMessage('Mock payment recorded.')
    linksHeading.current?.focus()
  }

  if (links === null) {
    return <main className="page">{storageError
      ? <div className="error-summary" role="alert">{storageError}</div>
      : <p role="status">Loading payment links…</p>}</main>
  }

  const visibleLinks = filter === 'All' ? links : links.filter((link) => getLinkStatus(link, now) === filter)

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">↗</span>
          <span>Payment Links <span className="brand-light">Manager</span></span>
        </div>
        <span className="demo-badge"><span aria-hidden="true" /> Demo mode</span>
      </header>

      <main className="page">
        <div className="page-heading">
          <div>
            <p className="eyebrow">PAYMENTS / PAYMENT LINKS</p>
            <h1>Payment links</h1>
            <p className="subheading">Create and keep track of your payment requests in one place.</p>
          </div>
        </div>

        <div className="notice">
          <span className="notice-icon" aria-hidden="true">i</span>
          <p><strong>You’re in demo mode.</strong> Data is saved in this browser. No real payments are processed.</p>
        </div>
        {storageError && <div className="error-summary" role="alert">{storageError}</div>}

        <div className="workspace">
          <section className="panel create-panel" aria-labelledby="create-heading">
            <div className="panel-heading">
              <div>
                <p className="section-kicker">NEW REQUEST</p>
                <h2 id="create-heading">Create payment link</h2>
                <p>Fill in the details to create a mock link.</p>
              </div>
            </div>
            <form noValidate onSubmit={handleSubmit}>
              {Object.keys(errors).length > 0 && (
                <div className="error-summary" role="alert">
                  Please review the highlighted fields.
                </div>
              )}
              <div className="field">
                <label htmlFor="amount">Amount <span className="required">*</span></label>
                <div className="amount-input">
                  <span aria-hidden="true">₹</span>
                  <input id="amount" required inputMode="decimal" placeholder="0.00" value={input.amount}
                    onChange={(event) => updateInput('amount', event.target.value)}
                    aria-invalid={Boolean(errors.amount)} aria-describedby={errors.amount ? 'amount-error' : 'amount-help'} />
                </div>
                {errors.amount ? <p className="field-error" id="amount-error">{errors.amount}</p> : <p className="field-help" id="amount-help">Between ₹0.01 and ₹5,00,000.00</p>}
              </div>
              <div className="field">
                <div className="label-row"><label htmlFor="description">Description <span className="required">*</span></label><span>{input.description.length}/100</span></div>
                <input id="description" required placeholder="What is this payment for?" value={input.description}
                  onChange={(event) => updateInput('description', event.target.value)}
                  aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? 'description-error' : undefined} />
                {errors.description && <p className="field-error" id="description-error">{errors.description}</p>}
              </div>
              <fieldset className="contact-fields" aria-describedby={errors.contact ? 'contact-error' : 'contact-help'}>
                <legend>Customer contact <span className="required">*</span></legend>
                <p className="field-help" id="contact-help">Provide an email address or phone number.</p>
                {errors.contact && <p className="field-error" id="contact-error">{errors.contact}</p>}
                <div className="field">
                  <label htmlFor="email">Email address</label>
                  <input id="email" type="email" placeholder="customer@example.com" value={input.email}
                    onChange={(event) => updateInput('email', event.target.value)}
                    aria-invalid={Boolean(errors.email || errors.contact)} aria-describedby={errors.email ? 'email-error' : errors.contact ? 'contact-error' : undefined} />
                  {errors.email && <p className="field-error" id="email-error">{errors.email}</p>}
                </div>
                <div className="or-divider"><span>or</span></div>
                <div className="field">
                  <label htmlFor="phone">Phone number</label>
                  <div className="phone-input">
                    <span aria-hidden="true">+91</span>
                    <input id="phone" type="tel" placeholder="98765 43210" value={input.phone}
                      onChange={(event) => updateInput('phone', event.target.value)}
                      aria-invalid={Boolean(errors.phone || errors.contact)} aria-describedby={`${errors.phone ? 'phone-error ' : errors.contact ? 'contact-error ' : ''}phone-help`} />
                  </div>
                  {errors.phone && <p className="field-error" id="phone-error">{errors.phone}</p>}
                  <p className="field-help" id="phone-help">Country code +91 is fixed. Enter a 10-digit Indian mobile number.</p>
                </div>
              </fieldset>
              <div className="field expiry-field">
                <div className="label-row"><label htmlFor="expiry">Expiry date and time</label><span>Optional</span></div>
                <input id="expiry" type="datetime-local" value={input.expiry}
                  onChange={(event) => updateInput('expiry', event.target.value)}
                  aria-invalid={Boolean(errors.expiry)} aria-describedby={errors.expiry ? 'expiry-error' : 'expiry-help'} />
                {errors.expiry ? <p className="field-error" id="expiry-error">{errors.expiry}</p> : <p className="field-help" id="expiry-help">Uses your local time zone.</p>}
              </div>
              <div className="partial-option">
                <label className="checkbox-label" htmlFor="allow-partial">
                  <input id="allow-partial" type="checkbox" checked={input.allowPartialPayments}
                    onChange={(event) => {
                      const checked = event.target.checked
                      setInput((current) => ({ ...current, allowPartialPayments: checked }))
                      setErrors((current) => {
                        const next = { ...current }
                        delete next.minimumFirstPayment
                        return next
                      })
                    }} />
                  Allow partial payments
                </label>
                {input.allowPartialPayments && (
                  <div className="field minimum-field">
                    <label htmlFor="minimum-first-payment">Minimum first payment <span className="required">*</span></label>
                    <div className="amount-input">
                      <span aria-hidden="true">₹</span>
                      <input id="minimum-first-payment" required inputMode="decimal" placeholder="0.00"
                        value={input.minimumFirstPayment}
                        onChange={(event) => updateInput('minimumFirstPayment', event.target.value)}
                        aria-invalid={Boolean(errors.minimumFirstPayment)}
                        aria-describedby={errors.minimumFirstPayment ? 'minimum-first-payment-error' : 'minimum-first-payment-help'} />
                    </div>
                    {errors.minimumFirstPayment
                      ? <p className="field-error" id="minimum-first-payment-error">{errors.minimumFirstPayment}</p>
                      : <p className="field-help" id="minimum-first-payment-help">Required for the first payment; no more than the link amount.</p>}
                  </div>
                )}
              </div>
              <button className="primary-button" type="submit">Create payment link <span aria-hidden="true">→</span></button>
            </form>
          </section>

          <section className="panel links-panel" aria-labelledby="links-heading">
            <div className="panel-heading list-heading">
              <div>
                <p className="section-kicker">YOUR REQUESTS</p>
                <h2 id="links-heading" ref={linksHeading} tabIndex={-1}>All payment links <span className="count">{links.length}</span></h2>
                <p>Manage and monitor your payment links.</p>
              </div>
            </div>
            <div className="filters" role="group" aria-label="Filter by status">
              {filters.map((option) => (
                <button key={option} type="button" className={filter === option ? 'filter active-filter' : 'filter'}
                  aria-pressed={filter === option} onClick={() => setFilter(option)}>
                  {option} <span>{option === 'All' ? links.length : links.filter((link) => getLinkStatus(link, now) === option).length}</span>
                </button>
              ))}
            </div>
            <div className="feedback" aria-live="polite">{message}</div>
            {visibleLinks.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon" aria-hidden="true">↗</span>
                <h3>No {filter === 'All' ? '' : `${filter.toLowerCase()} `}payment links yet</h3>
                <p>{filter === 'All' ? 'Create a payment link to get started.' : 'Try another filter or create a new link.'}</p>
              </div>
            ) : (
              <ul className="link-list">
                {visibleLinks.map((link) => {
                  const status = getLinkStatus(link, now)
                  return (
                  <li className="link-card" key={link.id}>
                    <div className="card-top">
                      <div className="link-icon" aria-hidden="true">↗</div>
                      <div className="link-details">
                        <h3>{link.description || 'Untitled payment'}</h3>
                        <p>{[link.email, link.phone].filter(Boolean).join(' · ')}</p>
                      </div>
                      <span className={`status status-${status.toLowerCase().replace(' ', '-')}`}><span aria-hidden="true" />{status}</span>
                    </div>
                    <div className="card-bottom">
                      <div>
                        <strong className="link-amount">{formatINR(link.amountPaise)}</strong>
                        <p className="balances">Paid {formatINR(link.amountPaidPaise)} <span aria-hidden="true">·</span> Due {formatINR(getAmountDue(link))}</p>
                        <p className="expiry-text">{link.expiresAt === null ? 'No expiry' : `Expires ${formatTimestamp(new Date(link.expiresAt).toISOString())}`}</p>
                      </div>
                      {(status === 'Active' || status === 'Partially paid') && paymentId !== link.id && (
                        <button className="secondary-button" type="button" onClick={() => startPayment(link)}
                          aria-label={`Record payment for ${link.description}`}>Record payment</button>
                      )}
                    </div>
                    {(status === 'Active' || status === 'Partially paid') && paymentId === link.id && (
                      <form className="payment-form" noValidate onSubmit={(event) => handlePayment(event, link)}>
                        <label htmlFor={`payment-${link.id}`}>Payment amount for {link.description}</label>
                        <div className="amount-input">
                          <span aria-hidden="true">₹</span>
                          <input id={`payment-${link.id}`} inputMode="decimal" autoFocus value={paymentAmount}
                            onChange={(event) => { setPaymentAmount(event.target.value); setPaymentError('') }}
                            aria-invalid={Boolean(paymentError)}
                            aria-describedby={paymentError ? `payment-error-${link.id}` : `payment-help-${link.id}`} />
                        </div>
                        {paymentError
                          ? <p className="field-error" id={`payment-error-${link.id}`} role="alert">{paymentError}</p>
                          : <p className="field-help" id={`payment-help-${link.id}`}>Amount due: {formatINR(getAmountDue(link))}{link.allowPartialPayments && link.amountPaidPaise === 0 && link.minimumFirstPaymentPaise !== null ? `; minimum first payment: ${formatINR(link.minimumFirstPaymentPaise)}` : ''}.</p>}
                        <div className="payment-actions">
                          <button className="secondary-button" type="submit">Save payment</button>
                          <button className="secondary-button" type="button" onClick={() => { setPaymentId(null); linksHeading.current?.focus() }}>Cancel</button>
                        </div>
                      </form>
                    )}
                  </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
        <footer>Payment Links Manager <span>·</span> Demo environment</footer>
      </main>
    </div>
  )
}

export default App
