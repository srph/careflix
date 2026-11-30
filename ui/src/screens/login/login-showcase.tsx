import poster from '~/assets/showcase-poster.jpg'
import { ShowcaseDialog } from '~/components/showcase-dialog/showcase-dialog'
import { DiscordButton } from './login-splash'

interface Props {
  /** The login page's Discord sign-in, shared with the button shown when the film ends. */
  state: string
  onDiscord: () => void
}

/**
 * "What's Careflix? Watch the tour": a pill under the Discord button that plays the showcase film
 * over the page. When the film ends, it offers the Discord sign-in.
 */
export function LoginShowcase({ state, onDiscord }: Props) {
  return (
    <ShowcaseDialog
      title="Welcome to Careflix"
      endingTitle="Start your first watch party"
      endingAction={
        <div className="w-[min(340px,100%)]">
          <DiscordButton state={state} onClick={onDiscord} />
        </div>
      }
      closeLabel="Skip to sign-in"
      trigger={
        <button
          type="button"
          data-reaction-shelf
          className="mx-auto mt-4 flex cursor-pointer items-center gap-3 rounded-full bg-neutral-900 py-1.5 pr-5 pl-1.5 text-left whitespace-nowrap ring-1 ring-neutral-800 transition-colors duration-150 hover:bg-neutral-800 motion-reduce:transition-none">
          <span className="relative h-9 w-16 flex-none overflow-hidden rounded-full">
            <img src={poster} alt="" className="size-full object-cover brightness-75" />
            <span className="absolute inset-0 grid place-items-center text-10 leading-none text-white">
              <i className="fa fa-play" aria-hidden="true" />
            </span>
          </span>
          <span>
            {/* The space keeps the button's name "What’s Careflix? Watch the tour", not "Careflix?Watch". */}
            <span className="block text-sm/tight font-semibold">What’s Careflix?</span>{' '}
            <span className="block text-xs/tight text-neutral-400">Watch the tour</span>
          </span>
        </button>
      }
    />
  )
}
