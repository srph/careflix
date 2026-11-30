import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ShowcaseDialog } from './showcase-dialog'

/** Opens it with the browser's answer to "play this, with sound". */
function open(play = vi.fn().mockResolvedValue(undefined)) {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play)
  render(
    <ShowcaseDialog
      title="The tour"
      endingTitle="Your turn"
      endingAction={<button type="button">Next step</button>}
      closeLabel="Skip it"
      trigger={<button type="button">Watch</button>}
    />
  )
  fireEvent.click(screen.getByRole('button', { name: 'Watch' }))
  return screen.getByRole('dialog', { name: 'The tour' })
}

afterEach(() => vi.restoreAllMocks())

describe('ShowcaseDialog', () => {
  it('plays the film in a dialog, opened from the trigger', () => {
    const play = vi.fn().mockResolvedValue(undefined)
    const dialog = open(play)
    const video = within(dialog).getByTestId('showcase-player').querySelector('video')!
    expect(video.getAttribute('src')).toBe('/showcase.mp4')
    expect(play).toHaveBeenCalledTimes(1)
    expect(video.muted).toBe(false)
    expect(within(dialog).queryByText('Your turn')).toBeNull()
  })

  it('plays it muted where the browser refuses sound', async () => {
    const play = vi.fn().mockRejectedValueOnce(new Error('NotAllowedError')).mockResolvedValue(undefined)
    const dialog = open(play)
    const video = within(dialog).getByTestId('showcase-player').querySelector('video')!
    await vi.waitFor(() => expect(play).toHaveBeenCalledTimes(2))
    expect(video.muted).toBe(true)
  })

  it('closes from the link under the player', () => {
    const dialog = open()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Skip it' }))
    expect(screen.queryByRole('dialog', { name: 'The tour' })).toBeNull()
  })

  it('shows the next step when the film ends, and plays it again on request', () => {
    const play = vi.fn().mockResolvedValue(undefined)
    const dialog = open(play)
    const video = within(dialog).getByTestId('showcase-player').querySelector('video')!

    fireEvent.ended(video)
    expect(within(dialog).getByText('Your turn')).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: 'Next step' })).toBeTruthy()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Watch again' }))
    expect(play).toHaveBeenCalledTimes(2)
    expect(within(dialog).queryByText('Your turn')).toBeNull()
  })
})
