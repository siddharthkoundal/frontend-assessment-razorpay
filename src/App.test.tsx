import { render } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from './App'

test('mounts the application', () => {
  const { container } = render(<App />)
  expect(container).toBeInTheDocument()
})
