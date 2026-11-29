import { render, screen, within } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '~/lib/query/client'
import { axios } from '~/lib/axios/axios'
import { AppAdminPage } from './app-admin-page'
import type { AdminOverview } from './app-admin-queries'

vi.mock('~/lib/axios/axios', () => ({ axios: { get: vi.fn() } }))

const person = (id: number, name: string) => ({ id, name, avatar: '' })
const overview: AdminOverview = {
  users: [
    {
      ...person(2, 'Joyce'),
      email: 'joyce@example.test',
      discord_username: 'joyce',
      parties_count: 1,
      created_at: new Date().toISOString()
    }
  ],
  parties: [
    {
      id: 7,
      title: 'Sintel',
      creator: person(1, 'Kier'),
      members: [person(1, 'Kier'), person(2, 'Joyce')],
      last_activity_at: null,
      created_at: new Date().toISOString()
    }
  ],
  invitations: [
    {
      id: 3,
      party_id: 7,
      title: 'Sintel',
      sender: person(1, 'Kier'),
      recipient: person(2, 'Joyce'),
      status: 'expired',
      created_at: new Date().toISOString()
    }
  ]
}

function renderPage() {
  const client = createQueryClient()
  render(
    <QueryClientProvider client={client}>
      <AppAdminPage />
    </QueryClientProvider>
  )
  return client
}

afterEach(() => vi.clearAllMocks())

describe('AppAdminPage', () => {
  it('lists recent users, parties and invitations', async () => {
    vi.mocked(axios.get).mockResolvedValue([null, { data: overview }] as any)
    renderPage()

    await screen.findByText('Kier → Joyce')
    const users = screen.getByRole('region', { name: 'Recent users' })
    expect(within(users).getByText('Joyce')).toBeTruthy()
    expect(within(users).getByText('joyce@example.test · @joyce')).toBeTruthy()

    const parties = screen.getByRole('region', { name: 'Recent parties' })
    expect(within(parties).getByText('Sintel')).toBeTruthy()
    expect(within(parties).getByText('by Kier · 2 members')).toBeTruthy()

    const invitations = screen.getByRole('region', { name: 'Recent invitations' })
    expect(within(invitations).getByText('Kier → Joyce')).toBeTruthy()
    expect(within(invitations).getByText('expired')).toBeTruthy()
  })

  it('tells everyone else there is nothing here', async () => {
    const error = Object.assign(new Error('Not found'), { response: { status: 404 } })
    vi.mocked(axios.get).mockResolvedValue([error] as any)
    renderPage()

    expect((await screen.findByRole('alert')).textContent).toContain('There’s nothing here.')
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull()
  })
})
