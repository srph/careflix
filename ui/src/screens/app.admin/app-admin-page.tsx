import type { ReactNode } from 'react'
import type { AxiosError } from 'axios'
import { PageTitle } from '~/components/page-title/page-title'
import { UiContainer } from '~/components/ui-container/ui-container'
import { UiAvatar } from '~/components/ui-avatar/ui-avatar'
import { UiButton } from '~/components/ui-button/ui-button'
import { UiSkeleton } from '~/components/ui-skeleton/ui-skeleton'
import { cn } from '~/utils/cn'
import { useAdminOverviewQuery, type AdminInvitation, type AdminOverview } from './app-admin-queries'

const LABEL = 'font-label text-xs font-bold tracking-label uppercase'
const ROW = 'flex min-h-14 items-center gap-3 border-b border-neutral-900 py-2.5'

const STATUS: Record<AdminInvitation['status'], string> = {
  pending: 'text-amber-300',
  accepted: 'text-emerald-300',
  declined: 'text-rose-400',
  cancelled: 'text-neutral-400',
  expired: 'text-neutral-400'
}

export function AppAdminPage() {
  const overview = useAdminOverviewQuery()
  const notFound = (overview.error as AxiosError | null)?.response?.status === 404

  return (
    <>
      <PageTitle title="Admin" />

      <UiContainer size="lg">
        <h1 className="pt-8 pb-2 text-2xl font-bold">Admin</h1>

        {overview.status === 'error' ? (
          <div role="alert" className="flex flex-col items-start gap-3 py-8 text-neutral-300">
            {notFound ? (
              'There’s nothing here.'
            ) : (
              <>
                Couldn’t load the admin page.
                <UiButton type="button" onClick={() => void overview.refetch()}>
                  <i className="fa fa-repeat" aria-hidden="true" />
                  Retry
                </UiButton>
              </>
            )}
          </div>
        ) : (
          <div className="grid gap-10 pt-4 pb-20 lg:grid-cols-3 lg:gap-8">
            <Users data={overview.data} />
            <Parties data={overview.data} />
            <Invitations data={overview.data} />
          </div>
        )}
      </UiContainer>
    </>
  )
}

function Section({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section aria-label={title} aria-busy={count === undefined} className="min-w-0">
      <h2 className={cn(LABEL, 'mb-1 flex gap-2 border-b border-neutral-800 pb-3 text-neutral-400')}>
        {title}
        {count !== undefined && <span className="text-neutral-600">{count}</span>}
      </h2>
      {count === undefined ? (
        Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={ROW}>
            <UiSkeleton className="size-8 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <UiSkeleton width="50%" />
              <UiSkeleton width="70%" className="h-3" />
            </div>
          </div>
        ))
      ) : count === 0 ? (
        <p className="py-4 text-neutral-500">None yet.</p>
      ) : (
        <ul>{children}</ul>
      )}
    </section>
  )
}

function Row({
  avatar,
  title,
  detail,
  aside
}: {
  avatar: ReactNode
  title: ReactNode
  detail: ReactNode
  aside: ReactNode
}) {
  return (
    <li className={ROW}>
      <div className="flex shrink-0">{avatar}</div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-bold">{title}</div>
        <div className="truncate text-xs text-neutral-400">{detail}</div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5 text-xs text-neutral-400">{aside}</div>
    </li>
  )
}

function Users({ data }: { data?: AdminOverview }) {
  return (
    <Section title="Recent users" count={data?.users.length}>
      {data?.users.map((user) => (
        <Row
          key={user.id}
          avatar={<UiAvatar user={user} />}
          title={user.name}
          detail={[user.email, user.discord_username && `@${user.discord_username}`].filter(Boolean).join(' · ')}
          aside={
            <>
              <Ago at={user.created_at} />
              <span>
                {user.parties_count} part{user.parties_count === 1 ? 'y' : 'ies'}
              </span>
            </>
          }
        />
      ))}
    </Section>
  )
}

function Parties({ data }: { data?: AdminOverview }) {
  return (
    <Section title="Recent parties" count={data?.parties.length}>
      {data?.parties.map((party) => (
        <Row
          key={party.id}
          avatar={
            <div className="flex -space-x-2">
              {party.members.slice(0, 3).map((member) => (
                <UiAvatar key={member.id} user={member} className="ring-2 ring-neutral-950" />
              ))}
            </div>
          }
          title={party.title ?? 'Removed title'}
          detail={[
            party.creator && `by ${party.creator.name}`,
            `${party.members.length} member${party.members.length === 1 ? '' : 's'}`
          ]
            .filter(Boolean)
            .join(' · ')}
          aside={
            <>
              <Ago at={party.created_at} />
              <span>#{party.id}</span>
            </>
          }
        />
      ))}
    </Section>
  )
}

function Invitations({ data }: { data?: AdminOverview }) {
  return (
    <Section title="Recent invitations" count={data?.invitations.length}>
      {data?.invitations.map((invitation) => (
        <Row
          key={invitation.id}
          avatar={<UiAvatar user={invitation.recipient} />}
          title={`${invitation.sender?.name ?? 'Someone'} → ${invitation.recipient?.name ?? 'someone'}`}
          detail={invitation.title ?? 'Removed title'}
          aside={
            <>
              <Ago at={invitation.created_at} />
              <span className={cn(LABEL, 'text-10', STATUS[invitation.status])}>{invitation.status}</span>
            </>
          }
        />
      ))}
    </Section>
  )
}

/** "5m ago", up to a week; then the date. The full time is in the tooltip. */
function Ago({ at }: { at: string }) {
  const date = new Date(at)
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60_000))
  const text =
    minutes < 1
      ? 'just now'
      : minutes < 60
        ? `${minutes}m ago`
        : minutes < 1440
          ? `${Math.floor(minutes / 60)}h ago`
          : minutes < 10080
            ? `${Math.floor(minutes / 1440)}d ago`
            : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  return (
    <time dateTime={at} title={date.toLocaleString()}>
      {text}
    </time>
  )
}
