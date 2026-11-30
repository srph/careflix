import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppHomeShowcase } from './app-home-showcase'

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
})

describe('AppHomeShowcase', () => {
  it('plays the film from the nav button, and goes back to the library when it ends', () => {
    render(<AppHomeShowcase />)
    fireEvent.click(screen.getByRole('button', { name: 'Watch the tour' }))
    const dialog = screen.getByRole('dialog', { name: 'The Careflix tour' })

    fireEvent.ended(within(dialog).getByTestId('showcase-player').querySelector('video')!)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Pick something to watch' }))
    expect(screen.queryByRole('dialog', { name: 'The Careflix tour' })).toBeNull()
  })
})
