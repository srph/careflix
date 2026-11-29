import * as React from 'react'
import { UiAvatar } from '~/components/ui-avatar/ui-avatar'
import { UiContainer } from '~/components/ui-container/ui-container'
import { Link } from 'react-router'

import { AppHeadingSettings } from '~/screens/app/app-heading-settings'

import { useAuthUser } from '~/lib/auth/auth-queries'
import { useIsPWA } from '~/hooks/use-is-pwa'
import { DiscordMark } from '~/components/discord-mark/discord-mark'

import { config } from '~/config'
import asset_author from '~/assets/author.jpg'

const ITEM = 'flex items-center border-b border-neutral-900 p-4 text-white first:border-t'
const SOCIAL =
  'inline-flex size-9 items-center justify-center rounded-full text-base leading-none text-neutral-400 transition-colors hover:bg-neutral-900 hover:text-white'

function MenuItem({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <React.Fragment>
      <div className="w-6 text-neutral-400">
        <i className={`fa ${icon}`} />
      </div>

      <div>{children}</div>

      <div className="ml-auto">
        <i className="fa fa-angle-right" />
      </div>
    </React.Fragment>
  )
}

/**
 * Use this to create a route instead of typing everything down
 */
export function AppSettingsPage() {
  const user = useAuthUser()
  const isPWA = useIsPWA()

  return (
    <React.Fragment>
      <AppHeadingSettings title="Settings" backUrl="/" />

      <UiContainer size="sm">
        <div className="relative h-[calc(100%-50px)]">
          <div className="-mt-4 flex items-center px-4 pt-12 pb-8">
            <div className="mr-4 shrink-0">
              <UiAvatar user={user} size="l" />
            </div>

            {/* min-w-0 lets the name shrink so it can end in an ellipsis. */}
            <div className="w-full min-w-0">
              <h2 className="truncate text-2xl font-bold">{user.name}</h2>
              <div className="shrink-0 text-neutral-400">
                <h6 className="font-label text-xs font-bold tracking-label uppercase">View Your Profile</h6>
              </div>
            </div>

            <div className="ml-auto pl-4">
              <i className="fa fa-angle-right" />
            </div>
          </div>

          <div>
            {!isPWA && (
              <Link to="/download" className={ITEM}>
                <MenuItem icon="fa-android">Download the app</MenuItem>
              </Link>
            )}

            <Link to="/settings/faq" className={ITEM}>
              <MenuItem icon="fa-question">Frequently asked questions</MenuItem>
            </Link>

            <a href={config.links.changelogs} target="_blank" className={ITEM}>
              <MenuItem icon="fa-newspaper-o">Changelogs</MenuItem>
            </a>

            {user.can_view_admin && (
              <Link to="/admin" className={ITEM}>
                <MenuItem icon="fa-lock">Admin</MenuItem>
              </Link>
            )}

            <Link to="/logout" className={ITEM}>
              <MenuItem icon="fa-long-arrow-left">Logout</MenuItem>
            </Link>
          </div>

          <div className="absolute inset-x-4 bottom-4 text-center">
            <div className="mb-4">
              <UiAvatar img={asset_author} size="m" />
            </div>

            <h6 className="font-label text-xs font-bold tracking-label text-neutral-400 uppercase">
              Crafted by Kier Borromeo
            </h6>

            <div className="mt-2 flex justify-center gap-1">
              <a href={config.links.github} target="_blank" rel="noreferrer" aria-label="GitHub" className={SOCIAL}>
                <i className="fa fa-github" aria-hidden="true" />
              </a>
              <a href={config.links.discord} target="_blank" rel="noreferrer" aria-label="Discord" className={SOCIAL}>
                <DiscordMark />
              </a>
              <a href={config.links.twitter} target="_blank" rel="noreferrer" aria-label="Twitter" className={SOCIAL}>
                <i className="fa fa-twitter" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </UiContainer>
    </React.Fragment>
  )
}
