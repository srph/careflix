import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppSettingsPage } from './app-settings-page'

const session = vi.hoisted(() => ({ user: { id: 1, name: 'Kier', avatar: '' } as Partial<AppUser> }))
vi.mock('~/lib/auth/auth-queries', () => ({ useAuthUser: () => session.user }))
vi.mock('~/hooks/use-is-pwa', () => ({ useIsPWA: () => false }))

function renderPage() {
  render(
    <MemoryRouter>
      <AppSettingsPage />
    </MemoryRouter>
  )
}

afterEach(() => {
  session.user = { id: 1, name: 'Kier', avatar: '' }
})

describe('AppSettingsPage', () => {
  it('links to the admin page only for someone who may open it', () => {
    renderPage()
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Account settings' })).toBeNull()
  })

  it('links to GitHub, Discord and Twitter', () => {
    renderPage()
    for (const name of ['GitHub', 'Discord', 'Twitter']) {
      expect(screen.getByRole('link', { name }).getAttribute('href')).toMatch(/^https:\/\//)
    }
  })

  it('shows the admin link when the API says so', () => {
    session.user = { ...session.user, can_view_admin: true }
    renderPage()
    expect(screen.getByRole('link', { name: 'Admin' }).getAttribute('href')).toBe('/admin')
  })
})
