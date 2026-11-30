import { Dialog } from '@base-ui/react/dialog'
import { ShowcaseDialog } from '~/components/showcase-dialog/showcase-dialog'
import { UiButton } from '~/components/ui-button/ui-button'

/**
 * "Tour": a button in the library's nav (from `sm` up) that plays the showcase film over the page, for
 * someone looking around on their own. A watch party takes friends; the film shows one.
 */
export function AppHomeShowcase() {
  return (
    <ShowcaseDialog
      title="The Careflix tour"
      endingTitle="Start a watch party"
      endingAction={
        <Dialog.Close render={<UiButton variant="primary" size="l" round glow />}>Pick something to watch</Dialog.Close>
      }
      closeLabel="Skip the tour"
      trigger={
        <UiButton
          round
          aria-label="Watch the tour"
          // Phones have no room for it beside the search field.
          className="hidden h-10.5 px-4 sm:inline-flex">
          <i className="fa fa-play text-[9px]" aria-hidden="true" />
          Tour
        </UiButton>
      }
    />
  )
}
