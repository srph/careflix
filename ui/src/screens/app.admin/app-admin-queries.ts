import { useQuery } from '@tanstack/react-query'
import { get } from '~/lib/query/get'
import { queryKeys } from '~/query-keys'

type AdminPerson = Pick<AppUser, 'id' | 'name' | 'avatar'>

export interface AdminUser extends AdminPerson {
  email: string | null
  discord_username: string | null
  parties_count: number
  created_at: string
}

export interface AdminParty {
  id: AppId
  /** The show, plus season and episode for a series. Null if the video is gone. */
  title: string | null
  creator: AdminPerson | null
  members: AdminPerson[]
  last_activity_at: string | null
  created_at: string
}

export interface AdminInvitation {
  id: AppId
  party_id: AppId
  title: string | null
  sender: AdminPerson | null
  recipient: AdminPerson | null
  status: 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired'
  created_at: string
}

export interface AdminOverview {
  users: AdminUser[]
  parties: AdminParty[]
  invitations: AdminInvitation[]
}

/** The newest 30 of each. Anyone the API doesn't allow gets a 404. */
export function useAdminOverviewQuery() {
  return useQuery({
    queryKey: queryKeys.admin.overview(),
    queryFn: ({ signal }) => get<AdminOverview>('/api/admin', undefined, signal)
  })
}
