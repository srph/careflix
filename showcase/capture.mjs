/*
  Photographs the real app for the film: runs it against a mocked API and a fake Pusher (the fixtures in
  fixtures.mjs), and saves each screen the film needs as a static page in screens/, with the app's own stylesheet.
  showcase.js then animates those pages. Nothing here needs the API or a database.

    node capture.mjs               every screen, into screens/
    node capture.mjs --shots dir   also a PNG of each, to check them
    node capture.mjs --only room   one set of screens (login, home, alone, join, room, invited, invite, small, closed)

  Needs the UI's dev server: `npm run start -- --host 127.0.0.1 --port 8486` in ui/ (or set APP to its URL).
*/

import { createRequire } from 'node:module'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import * as fx from './fixtures.mjs'

const here = import.meta.dirname
const repo = join(here, '..')
const { chromium } = createRequire(join(repo, 'ui/package.json'))('@playwright/test')

const args = process.argv.slice(2)
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const APP = process.env.APP ?? 'http://127.0.0.1:8486'
const shots = option('--shots', null)
const only = option('--only', null)

const SIZE = { width: 1280, height: 720 }
const everyone = [fx.joyce, fx.mira, fx.leo, fx.andrea, fx.paolo]

const browser = await chromium.launch()

/**
 * A signed-in browser tab with the API and Pusher mocked. Returns the page and an `emit` for Pusher events.
 * `room` is the room the tab is in; `found` is what a party code finds; `accepted` is what accepting an
 * invitation returns, once `answer` (a promise) lets the API reply.
 */
const open = async ({
  viewer = fx.kier,
  invitations = [],
  logs = [],
  room = fx.room,
  found = fx.room,
  accepted = fx.roomAccepted,
  answer = null,
  history = [],
  recents = [],
  online = [fx.kier, fx.joyce, fx.mira],
  signedOut = false
} = {}) => {
  const context = await browser.newContext({
    viewport: SIZE,
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference'
  })
  const page = await context.newPage()
  if (!signedOut) await context.addCookies([{ name: 'app_token', value: 'showcase', url: APP }])
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async () => {} },
      configurable: true
    })
  })

  let socket
  const emit = (channel, event, data) => socket.send(JSON.stringify({ channel, event, data: JSON.stringify(data) }))
  await page.routeWebSocket(/pusher/, (connection) => {
    socket = connection
    connection.send(
      JSON.stringify({
        event: 'pusher:connection_established',
        data: JSON.stringify({ socket_id: '1.1', activity_timeout: 120 })
      })
    )
    connection.onMessage((raw) => {
      const payload = JSON.parse(String(raw))
      if (payload.event !== 'pusher:subscribe') return
      const ids = online.map((user) => String(user.id))
      emit(payload.data.channel, 'pusher_internal:subscription_succeeded', {
        presence: {
          ids,
          hash: Object.fromEntries(ids.map((id) => [id, {}])),
          count: ids.length
        }
      })
    })
  })
  await page.route('**/broadcasting/auth', (route) =>
    route.fulfill({
      json: {
        auth: 'showcase:signature',
        channel_data: JSON.stringify({ user_id: viewer.id })
      }
    })
  )

  // Artwork, faces and the clip come from the repo, under made-up paths that save() rewrites.
  const file = (dir, type) => async (route) => {
    const name = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop())
    try {
      await route.fulfill({
        body: await readFile(join(dir, name)),
        contentType: type
      })
    } catch {
      await route.fulfill({ status: 404, body: '' })
    }
  }
  await page.route(
    '**/__seed/previews/*',
    file(process.env.PREVIEWS ?? join(repo, 'api/public/seed/previews'), 'image/jpeg')
  )
  await page.route('**/__avatars/*', file(join(repo, 'ui/src/assets/login'), 'image/webp'))
  await page.route('**/__clips/*', async (route) =>
    route.fulfill({
      body: await readFile(process.env.CLIP ?? join(here, 'clips/big-buck-bunny.mp4')),
      contentType: 'video/mp4'
    })
  )

  const paged = (url, source) => {
    const perPage = Number(url.searchParams.get('per_page') || 24)
    const current = Number(url.searchParams.get('page') || 1)
    return {
      data: source.slice((current - 1) * perPage, current * perPage),
      total: source.length,
      current_page: current,
      last_page: Math.max(1, Math.ceil(source.length / perPage))
    }
  }

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname
    const q = (url.searchParams.get('q') || url.searchParams.get('search') || '').toLowerCase()
    if (path === '/api/me') {
      if (signedOut)
        return route.fulfill({
          status: 401,
          json: { message: 'Unauthenticated.' }
        })
      return route.fulfill({ json: { ...viewer, invitations } })
    }
    let body = {}
    if (path === '/api/shows') {
      const type = url.searchParams.get('title_type')
      body = paged(
        url,
        fx.shows.filter((item) => (!type || item.title_type === type) && item.title.toLowerCase().includes(q))
      )
    } else if (path === '/api/me/parties') {
      const showId = url.searchParams.get('show_id')
      body = paged(
        url,
        fx.myParties.filter(
          (item) =>
            item.members.some((person) => person.id === viewer.id) &&
            item.video.show.title.toLowerCase().includes(q) &&
            (!showId || String(item.video.show.id) === showId)
        )
      )
    } else if (/^\/api\/shows\/\d+\/groups$/.test(path)) {
      const of = fx.shows.find((item) => String(item.id) === path.split('/')[3])
      body = [
        {
          id: 300 + of.id,
          show_id: of.id,
          title: 'Season 1',
          videos: of.episodes ?? []
        }
      ]
    } else if (/^\/api\/party-codes\/\d+$/.test(path)) {
      const match = [found, ...fx.myParties].find((item) => path.endsWith(item.join_code))
      if (!match) return route.fulfill({ status: 404, json: { message: 'Not found' } })
      body = match
    } else if (/^\/api\/parties\/\d+$/.test(path)) {
      body = [room, fx.room, ...fx.myParties].find((item) => path.endsWith(`/${item.id}`)) ?? room
    } else if (path.endsWith('/logs')) body = logs
    else if (path.endsWith('/accept')) {
      await answer
      body = { ...accepted, accepted_invitation_ids: invitations.map((item) => item.id), declined_invitation_ids: [] }
    } else if (path.endsWith('/invitations/search'))
      body = q ? everyone.filter((user) => user.name.toLowerCase().includes(q)) : recents
    else if (path.endsWith('/invitations')) body = history
    else if (path.endsWith('/invitations/send')) {
      const recipient = everyone.find((user) => user.id === route.request().postDataJSON().recipient_id)
      body = fx.invitation(900 + recipient.id, room, viewer, recipient)
    }
    await route.fulfill({ json: body })
  })

  return { page, emit, close: () => context.close() }
}

/** Saves the page as it stands: its DOM, with scripts dropped and fixture paths pointed back into the repo. */
const save = async (page, name) => {
  if (shots) {
    await mkdir(shots, { recursive: true })
    await page.screenshot({ path: join(shots, `${name}.png`) })
  }
  const html = await page.evaluate(() => {
    // Scroll positions don't survive a clone; the film restores them from these.
    for (const node of document.querySelectorAll('*')) {
      if (node.scrollTop) node.setAttribute('data-scroll-top', String(node.scrollTop))
      else node.removeAttribute('data-scroll-top')
    }
    const doc = document.documentElement.cloneNode(true)
    doc
      .querySelectorAll('script, link[rel="modulepreload"], style, link[rel="stylesheet"], audio, vite-error-overlay')
      .forEach((node) => node.remove())
    return doc.outerHTML
  })
  const css = await page.evaluate(() =>
    Array.from(document.styleSheets)
      .filter((sheet) => !sheet.href || sheet.href.startsWith(location.origin))
      .map((sheet) => Array.from(sheet.cssRules, (rule) => rule.cssText).join('\n'))
      .join('\n')
  )
  const dir = join(here, 'screens')
  await mkdir(dir, { recursive: true })
  const fonts =
    '<link href="https://fonts.googleapis.com/css2?family=Work+Sans:wght@400;700&amp;display=swap" rel="stylesheet"><link href="https://use.typekit.net/wta3dot.css" rel="stylesheet">'
  const page_ = html
    .replace(
      '</head>',
      `${fonts}<link rel="stylesheet" href="app.css"><link rel="stylesheet" href="../screen.css"></head>`
    )
    .replaceAll('/__seed/previews/', '../../api/public/seed/previews/')
    .replaceAll('/__avatars/', '../../ui/src/assets/login/')
    .replaceAll('/__clips/', '../clips/')
    .replaceAll('"/src/assets/', '"../../ui/src/assets/')
  // No doctype, like the app's own index.html: the pages lay out and scroll the way the app does.
  await writeFile(join(dir, `${name}.html`), page_)
  await writeFile(
    join(dir, 'app.css'),
    css
      .replaceAll('/__seed/previews/', '../../api/public/seed/previews/')
      .replaceAll(/url\("?\/node_modules\//g, (match) => match.replace('/node_modules/', '../../ui/node_modules/'))
  )
  console.log(`screens/${name}.html`)
}

const settle = (page, ms = 700) => page.waitForTimeout(ms)

const channel = `private-party.${fx.room.id}`
const controls = async (page) => {
  await page.mouse.move(400, 300)
  await page.mouse.move(420, 320)
  await settle(page, 300)
}
const enter = async (page, id = fx.room.id) => {
  await page.goto(`${APP}/watch/${id}`)
  await page.getByRole('textbox', { name: 'Message' }).waitFor()
  await settle(page, 1500)
}

const screens = {
  // The signed-out splash.
  async login() {
    const { page, close } = await open({ signedOut: true })
    await page.goto(`${APP}/login`)
    await settle(page, 2500)
    await save(page, 'login')
    await close()
  },

  // The library: scrolled to All titles with Big Buck Bunny's hover card up, then its details.
  async home() {
    const { page, close } = await open()
    await page.goto(`${APP}/`)
    await page.getByText('Big Buck Bunny').first().waitFor()
    await settle(page, 1200)
    const card = page.getByRole('button', {
      name: 'Details for Big Buck Bunny'
    })
    await page
      .getByRole('heading', { name: 'All titles' })
      .evaluate((heading) => heading.scrollIntoView({ block: 'start' }))
    await page.mouse.wheel(0, -110)
    await settle(page)
    await card.hover()
    await settle(page, 900)
    await save(page, 'home')
    await card.click()
    await settle(page, 1200)
    await save(page, 'home-movie')
    await close()
  },

  // Kier's room before anyone else arrives, with its code to share.
  async alone() {
    const { page, close } = await open({ room: fx.roomAlone, logs: fx.roomLogs().slice(0, 2) })
    await enter(page)
    await save(page, 'room-alone')
    await close()
  },

  // Joyce's side: her library, then the code typed into Join Party, with the room it finds.
  async join() {
    const { page, close } = await open({ viewer: fx.joyce, found: fx.roomPreview })
    await page.goto(`${APP}/`)
    await page.getByText('Big Buck Bunny').first().waitFor()
    await settle(page, 1200)
    await save(page, 'joyce-home')
    await page.getByRole('button', { name: 'Join Party' }).click()
    await settle(page)
    await page.keyboard.type('482913', { delay: 60 })
    await settle(page, 2500)
    await save(page, 'joyce-join')
    await close()
  },

  // The full room, from Kier's seat and from Joyce's, with everything the film will say already in the chat.
  async room() {
    for (const [viewer, name] of [
      [fx.kier, 'room'],
      [fx.joyce, 'room-joyce']
    ]) {
      const { page, close, emit } = await open({ viewer, logs: fx.roomLogs() })
      await enter(page)
      if (viewer === fx.kier) await controls(page)
      emit(channel, 'client-typing', {
        user: { id: fx.mira.id, name: 'Mira' }
      })
      emit(channel, 'client-reaction', { userId: fx.mira.id, emoji: '😱' })
      await page.getByRole('button', { name: 'React with 😂' }).click()
      await settle(page, 500)
      await save(page, name)
      await close()
    }
  },

  // Mira's side: an invitation to the room finds her in her library, as a pill, then opened. She accepts: the toast
  // says she's joining while the API answers, then rides into the room and settles over the picture.
  async invited() {
    let reply
    const answer = new Promise((resolve) => (reply = resolve))
    const { page, close } = await open({
      viewer: fx.mira,
      invitations: [fx.invitation(71, fx.roomInvited, fx.kier, fx.mira)],
      logs: fx.roomLogs().slice(0, 4),
      answer
    })
    await page.goto(`${APP}/`)
    await page.getByText('Big Buck Bunny').first().waitFor()
    await settle(page, 2500)
    await save(page, 'mira-home')
    await page.getByTestId('invitation-popup').getByRole('button').first().click()
    await settle(page, 1500)
    await save(page, 'mira-invite')
    await page.getByTestId('invitation-popup').getByRole('button', { name: 'Accept' }).click()
    await settle(page, 1200)
    await save(page, 'mira-joining')
    reply()
    await page.locator('[data-testid="invitation-card"][data-docked="true"]').waitFor()
    await settle(page, 1300)
    await save(page, 'mira-room')
    await close()
  },

  // The reel: the small things. Kier invites Mira from the room: the panel, the invite sent, and her joining.
  async invite() {
    const { page, close, emit } = await open({
      room: fx.roomTwo,
      logs: fx.roomLogs().slice(0, 3),
      recents: [fx.mira, fx.leo, fx.andrea]
    })
    await enter(page)
    await page.getByRole('button', { name: 'Invite people' }).click()
    await settle(page, 1500)
    await save(page, 'room-invite')
    await page.getByTestId('invite-person').filter({ hasText: 'Mira' }).getByTestId('invite-action').click()
    await settle(page, 1500)
    await save(page, 'room-invite-sent')
    const sent = fx.invitation(903, fx.roomTwo, fx.kier, fx.mira, 'accepted')
    emit(channel, 'invitation.accepted', {
      invitation: sent,
      member: { ...fx.mira, pivot: { is_active: true } }
    })
    emit(channel, 'log', { log: fx.roomLogs()[3] })
    await settle(page, 500)
    await save(page, 'room-invite-joined')
    await close()
  },

  async small() {
    const { page, close } = await open()
    await page.goto(`${APP}/`)
    await page.getByText('Big Buck Bunny').first().waitFor()
    await settle(page, 1200)
    await page.getByRole('combobox', { name: 'Search titles and parties' }).click()
    await page.keyboard.type('s', { delay: 60 })
    await settle(page, 1200)
    await save(page, 'reel-search')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await settle(page)
    await page.getByRole('button', { name: 'Caminandes Series' }).click()
    await page.getByRole('button', { name: 'Details', exact: true }).click()
    await settle(page, 1500)
    await save(page, 'reel-series')
    await close()
  },

  async closed() {
    const { page, close, emit } = await open({ logs: fx.roomLogs() })
    await enter(page)
    await controls(page)
    await page.getByRole('button', { name: 'Close Chat' }).click()
    await settle(page, 800)
    emit(channel, 'log', {
      log: fx.message(fx.joyce, 'he is SO gentle', '21:10:00')
    })
    await settle(page, 200)
    emit(channel, 'log', {
      log: fx.activity(fx.mira, 'paused', '21:10:05', { seconds: 128 })
    })
    await settle(page, 200)
    emit(channel, 'log', {
      log: fx.message(fx.mira, 'sorry, doorbell', '21:10:08')
    })
    emit(channel, 'client-typing', {
      user: { id: fx.joyce.id, name: 'Joyce' }
    })
    await settle(page, 600)
    await controls(page)
    await save(page, 'reel-closed')
    await page.getByRole('button', { name: 'Activity Overlay' }).click()
    await settle(page, 1200)
    await save(page, 'reel-activity')
    await close()
  }
}

try {
  for (const [name, run] of Object.entries(screens)) if (!only || only.split(',').includes(name)) await run()
} finally {
  await browser.close()
}
