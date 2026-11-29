import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { UiAccordion } from './ui-accordion'

describe('UiAccordion', () => {
  it('keeps a closed answer out of the page, and opens several at once', () => {
    render(
      <UiAccordion>
        <UiAccordion.Section title="First?">
          <a href="/one">One</a>
        </UiAccordion.Section>
        <UiAccordion.Section title="Second?">Two</UiAccordion.Section>
      </UiAccordion>
    )

    const first = screen.getByRole('button', { name: 'First?' })
    expect(first.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('link', { name: 'One' })).toBeNull()

    fireEvent.click(first)
    fireEvent.click(screen.getByRole('button', { name: 'Second?' }))

    expect(first.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('link', { name: 'One' })).toBeTruthy()
    expect(screen.getByText('Two')).toBeTruthy()
  })
})
