import { useCallback, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import poster from '~/assets/showcase-poster.jpg'
import { config } from '~/config'

interface Props {
  /** The button that opens it. The player grows out of it, and shrinks back into it. */
  trigger: ReactElement<Record<string, unknown>>
  title: string
  /** What the film's last frame says, and the button under it. `Dialog.Close` works in `endingAction`. */
  endingTitle: string
  endingAction: ReactNode
  /** The link under the player that closes it. */
  closeLabel: string
}

const EASE_MORPH = 'cubic-bezier(0.3, 0.7, 0.2, 1)'
const FADE = 'transition-opacity duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0'

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** The transform that puts `frame` over `from`: the player grows out of the trigger, and shrinks back into it. */
function transformFrom(frame: HTMLElement, from: HTMLElement) {
  const a = from.getBoundingClientRect()
  const b = frame.getBoundingClientRect()
  if (!b.width || !b.height) return null
  return `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`
}

/**
 * Plays the showcase film (`showcase/` at the repo root) over the page, from the caller's button.
 * When the film ends, it shows the caller's next step and offers to play it again.
 */
export function ShowcaseDialog({ trigger, title, endingTitle, endingAction, closeLabel }: Props) {
  const [open, setOpen] = useState(false)
  const [ended, setEnded] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const frame = useRef<HTMLDivElement | null>(null)
  const video = useRef<HTMLVideoElement | null>(null)

  // Runs as the player mounts, before it paints. Stable, so re-renders don't replay it.
  const growFromTrigger = useCallback((element: HTMLDivElement | null) => {
    frame.current = element
    if (!element || !opener.current || reducedMotion()) return
    const from = transformFrom(element, opener.current)
    if (from) element.animate?.([{ transform: from }, { transform: 'none' }], { duration: 450, easing: EASE_MORPH })
  }, [])

  // The film has music. A browser that won't start it with sound unasked gets it muted, and the controls unmute it.
  const startFilm = useCallback((element: HTMLVideoElement | null) => {
    video.current = element
    element?.play()?.catch(() => {
      element.muted = true
      element.play()?.catch(() => {})
    })
  }, [])

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (next) {
      setEnded(false)
      return
    }
    // Shrinks back while the popup fades out (both 300ms).
    if (!frame.current || !opener.current || reducedMotion()) return
    const to = transformFrom(frame.current, opener.current)
    if (to) {
      frame.current.animate?.([{ transform: 'none' }, { transform: to }], {
        duration: 300,
        easing: EASE_MORPH,
        fill: 'forwards'
      })
    }
  }

  function watchAgain() {
    if (!video.current) return
    setEnded(false)
    video.current.currentTime = 0
    void video.current.play()
  }

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Trigger ref={opener} render={trigger} />

      <Dialog.Portal>
        <Dialog.Backdrop className={`fixed inset-0 z-(--zindex-modal) bg-neutral-950/90 ${FADE}`} />
        <Dialog.Popup
          className={`fixed top-1/2 left-1/2 z-(--zindex-modal) w-full max-w-250 -translate-1/2 px-4 text-white outline-none sm:px-10 ${FADE}`}>
          <div className="mb-3 flex items-center justify-between">
            <Dialog.Title className="text-base font-bold">{title}</Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="grid size-8 cursor-pointer place-items-center rounded-full text-neutral-400 transition-colors duration-150 hover:bg-neutral-800 hover:text-white">
              <i className="fa fa-close" aria-hidden="true" />
            </Dialog.Close>
          </div>

          <div
            ref={growFromTrigger}
            data-testid="showcase-player"
            className="relative aspect-video origin-top-left overflow-hidden rounded-xl bg-black shadow-modal ring-1 ring-neutral-800">
            {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- no speech: its words are on screen */}
            <video
              ref={startFilm}
              src={config.showcase.videoUrl}
              poster={poster}
              controls
              playsInline
              className="size-full"
              onEnded={() => setEnded(true)}
            />
            {ended && (
              <div className="absolute inset-0 grid animate-status-in place-content-center justify-items-center gap-4 bg-neutral-950/85 px-6 text-center motion-reduce:animate-none">
                <p className="text-xl font-bold tracking-[-.02em] sm:text-2xl">{endingTitle}</p>
                {endingAction}
                <button
                  type="button"
                  onClick={watchAgain}
                  className="cursor-pointer rounded-full px-3 py-1.5 text-sm font-semibold text-neutral-400 transition-colors duration-150 hover:bg-neutral-800 hover:text-white">
                  Watch again
                </button>
              </div>
            )}
          </div>

          <div className="mt-3 flex justify-end">
            <Dialog.Close className="cursor-pointer rounded-full text-sm font-semibold text-pink-300 transition-colors duration-150 hover:text-pink-200">
              {closeLabel}
            </Dialog.Close>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
