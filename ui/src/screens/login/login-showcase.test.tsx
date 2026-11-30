import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LoginShowcase } from './login-showcase'

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
})

describe('LoginShowcase', () => {
  it('plays the film from the pill, and offers the Discord sign-in when it ends', () => {
    const onDiscord = vi.fn()
    render(<LoginShowcase state="idle" onDiscord={onDiscord} />)
    fireEvent.click(screen.getByRole('button', { name: 'What’s Careflix? Watch the tour' }))
    const dialog = screen.getByRole('dialog', { name: 'Welcome to Careflix' })
    expect(within(dialog).queryByRole('button', { name: 'Continue with Discord' })).toBeNull()

    fireEvent.ended(within(dialog).getByTestId('showcase-player').querySelector('video')!)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Continue with Discord' }))
    expect(onDiscord).toHaveBeenCalledTimes(1)
  })

  it('closes from Skip to sign-in', () => {
    render(<LoginShowcase state="idle" onDiscord={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'What’s Careflix? Watch the tour' }))
    fireEvent.click(screen.getByRole('button', { name: 'Skip to sign-in' }))
    expect(screen.queryByRole('dialog', { name: 'Welcome to Careflix' })).toBeNull()
  })
})
