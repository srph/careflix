/*
  The Careflix showcase film. One paused GSAP timeline drives everything on the stage, so the film can be scrubbed, and
  render.mjs can step it frame by frame into a video. Nothing here animates on the wall clock.

  The app isn't redrawn: capture.mjs photographs the real UI into screens/ (static pages, with the app's stylesheet),
  and this file moves them. Each scene shows one page, hides the parts that haven't happened yet, and brings them in
  on the timeline. Where the app animates with CSS keyframes (reactions, the status row, typing dots), the film
  scrubs those same keyframes instead of imitating them.
*/

const RECORD = new URLSearchParams(location.search).has('record')

const $ = (selector, root = document) => root.querySelector(selector)
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector))

const make = (tag, className, html = '', doc = document) => {
  const element = doc.createElement(tag)
  if (className) element.className = className
  element.innerHTML = html
  return element
}

// ---------- The beat ----------

// The film is cut on a grid, so a track can be laid under it: 120 BPM, first beat at 0s. With a music.mp3 beside
// this page, measure its tempo and first beat and change these two numbers; every scene moves with them.
const BEAT = 60 / 120
const FIRST_BEAT = 0
const beatAt = (count) => FIRST_BEAT + count * BEAT

// ---------- The pages ----------

// Every page in screens/. They all show in the one window, under one camera, except Joyce's room, which has its own.
const WINDOW = [
  'login',
  'home',
  'home-movie',
  'room-alone',
  'joyce-home',
  'joyce-join',
  'room',
  'mira-home',
  'mira-invite',
  'mira-joining',
  'mira-room',
  // The reel.
  'room-invite',
  'room-invite-sent',
  'room-invite-joined',
  'reel-closed',
  'reel-activity',
  'reel-series',
  'reel-search'
]

const screens = {}

const loadScreen = (name, parent) =>
  new Promise((resolve) => {
    const frame = make('iframe', 'screen')
    frame.dataset.screen = name
    frame.setAttribute('tabindex', '-1')
    frame.addEventListener('load', () => {
      const doc = frame.contentDocument
      screens[name] = {
        name,
        frame,
        doc,
        win: frame.contentWindow,
        video: doc.querySelector('video')
      }
      resolve()
    })
    frame.src = `screens/${name}.html`
    parent.prepend(frame)
  })

// The room's clip, fetched once and handed to every page's <video>. Left to fetch it themselves, a dozen pages
// would queue behind the browser's six connections to one host, and the last ones would never get a frame.
let clipUrl = null

/** A wait that gives up, so one picture that never arrives can't hold the film. */
const within = (promise, ms = 4000) => Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms))])

/** Makes a photographed page hold still: scroll positions back, fonts and pictures in, its own animations stopped. */
const prepare = async (screen) => {
  const { doc, video } = screen
  for (const node of $$('[data-scroll-top]', doc)) node.scrollTop = Number(node.dataset.scrollTop)
  await within(doc.fonts.ready)
  await within(
    Promise.all(
      ['400', '500', '600', '700'].map((weight) => doc.fonts.load(`${weight} 16px halyard-display`).catch(() => {}))
    )
  )
  await within(doc.fonts.load('14px FontAwesome').catch(() => {}))
  // Pictures below the fold are lazy in the app; the film wants them all.
  for (const image of $$('img', doc)) image.loading = 'eager'
  await within(Promise.all($$('img', doc).map((image) => image.decode().catch(() => {}))))
  if (video) {
    video.muted = true
    video.preload = 'auto'
    video.src = clipUrl
    video.load()
    if (video.readyState < 2)
      await within(new Promise((resolve) => video.addEventListener('loadeddata', resolve, { once: true })), 8000)
  }
  // What the app left running: endless ones (spinners, typing dots) follow the film's clock; the rest are done.
  screen.loops = []
  for (const animation of doc.getAnimations()) {
    animation.pause()
    if (animation.effect.getComputedTiming().iterations === Infinity) screen.loops.push(animation)
    else animation.finish()
  }
}

/** An element in a page, by test id, or by tag and text. */
const find = (screen, selector, text) => {
  const doc = screens[screen].doc
  const found = $$(selector.startsWith('@') ? `[data-testid="${selector.slice(1)}"]` : selector, doc)
  return text === undefined ? found[0] : found.find((node) => node.textContent.trim().includes(text))
}
const all = (screen, selector) =>
  $$(selector.startsWith('@') ? `[data-testid="${selector.slice(1)}"]` : selector, screens[screen].doc)

/** A point on an element, in its page's own pixels. */
const on = (element, fx = 0.5, fy = 0.5) => {
  const rect = element.getBoundingClientRect()
  return { x: rect.left + rect.width * fx, y: rect.top + rect.height * fy }
}

// ---------- What the timeline can't tween ----------

// Text, markup and CSS keyframes are set from the film's time on every frame, so they're right wherever it's sought.
const painters = []

/**
 * Swaps an element's markup at set times: `states` is [[seconds, html], ...]. Before the first, it keeps what it
 * was photographed with. Any CSS animations in the new markup play from the moment of the swap.
 */
const swap = (element, states) => {
  const first = element.innerHTML
  let shown = -2
  let animations = null
  painters.push((t) => {
    let index = -1
    while (index + 1 < states.length && states[index + 1][0] <= t) index++
    if (index !== shown) {
      element.innerHTML = index < 0 ? first : states[index][1]
      shown = index
      animations = null
    }
    if (index < 0) return
    animations ??= element.getAnimations({ subtree: true })
    for (const animation of animations) {
      animation.pause()
      animation.currentTime = (t - states[index][0]) * 1000
    }
  })
}

/** Plays an element's own CSS animations from `at`, and keeps it out of the picture before then and after `until`. */
const scrub = (element, at, until = Infinity, { hide = true } = {}) => {
  let animations = null
  painters.push((t) => {
    const active = t >= at && t < until
    if (hide) element.style.display = active ? '' : 'none'
    if (!active && hide) {
      animations = null
      return
    }
    animations ??= element.getAnimations({ subtree: true })
    for (const animation of animations) {
      animation.pause()
      animation.currentTime = Math.max(0, t - at) * 1000
    }
  })
}

/**
 * Tweens what GSAP's own properties don't cover: the CSS `scale` and `translate` the app's classes use, and scroll
 * positions. `apply` gets the value on every frame; more tweens can be added to the returned proxy's `p`.
 */
const drive = (tl, at, duration, apply, { from = 0, to = 1, ease = 'power2.out' } = {}) => {
  const proxy = { p: from }
  tl.to(proxy, { p: to, duration, ease }, at)
  painters.push(() => apply(proxy.p))
  return proxy
}

// A room's status line (the row above its composer) changes all through the film, from several scenes. They each
// add to this, and the film swaps the line once it has heard from all of them.
const statusLines = {}
const status = (screen, at, html) => (statusLines[screen] ??= []).push([at, html])

/** Types into an element a letter at a time: `text` appears between `from` and `to`, with a caret after it. */
const type = (element, text, from, to, { caret = true, keep = Infinity } = {}) => {
  const first = element.innerHTML
  const letters = Array.from(text)
  let shown = null
  painters.push((t) => {
    const count =
      t < from
        ? -1
        : t >= keep
          ? -1
          : Math.min(letters.length, Math.floor(((t - from) / (to - from)) * letters.length + 0.001))
    if (count === shown) return
    shown = count
    element.innerHTML =
      count < 0 ? first : `${letters.slice(0, count).join('')}${caret ? '<span class="film-caret"></span>' : ''}`
  })
}

// ---------- The room's picture ----------

// Every room page has the same <video>. The film decides where the clip is; `clip.t` is tweened like anything else.
const CLIP_STARTS = 100
const DURATION = 596
const clip = { t: 0, playing: 1 }

const clock = (seconds) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
const short = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

const isShown = (screen) =>
  screen.frame.checkVisibility({
    visibilityProperty: true,
    opacityProperty: true
  })

/** Puts every visible room's picture and controls where the clip is. Resolves once the pictures have got there. */
const paintRooms = () => {
  const waits = []
  for (const screen of Object.values(screens)) {
    if (!screen.video || !isShown(screen)) continue
    const { video, doc } = screen
    const offset = screen.clipOffset ?? 0
    const target = Math.min(video.duration - 0.05 || 55, Math.max(0, clip.t + offset))
    if (Math.abs(video.currentTime - target) > 1 / 120) {
      video.currentTime = target
      waits.push(within(new Promise((resolve) => video.addEventListener('seeked', resolve, { once: true })), 2000))
    }
    // The player's own controls, where the page has them up.
    // A short chat sits on the composer; a long one stays scrolled to its last message.
    const chat = $('[data-testid="chat-messages"]', doc)
    if (chat) chat.scrollTop = chat.scrollHeight
    const controls = $('[data-testid="player-controls"]', doc)
    if (!controls) continue
    const seconds = CLIP_STARTS + clip.t + offset
    const percent = `${(seconds / DURATION) * 100}%`
    controls.firstElementChild.textContent = clock(seconds)
    const track = $('[data-testid="slider-track"]', controls)
    track.children[0].style.width = percent
    track.children[1].style.insetInlineStart = percent
    const toggle = $('[data-testid="player-actions"] button i', doc)
    if (toggle) toggle.className = clip.playing > 0.5 ? 'fa fa-pause' : 'fa fa-play'
  }
  return Promise.all(waits)
}

/** Everything that follows the film's time without being tweened. Returns a promise for the pictures. */
const paint = (t) => {
  for (const screen of Object.values(screens)) {
    if (!isShown(screen)) continue
    for (const animation of screen.loops) animation.currentTime = t * 1000
  }
  for (const painter of painters) painter(t)
  return paintRooms()
}

// ---------- The camera ----------

const camera = { z: 1, cx: 640, cy: 360 }

/** Puts the app point (cx, cy) at the middle of the window at zoom z, without showing past the app's edges. */
const applyCamera = () => {
  const scale = 1.2 * camera.z
  const clamp = (value, min) => Math.min(0, Math.max(min, value))
  const x = clamp(768 - camera.cx * scale, 1536 - 1280 * scale)
  const y = clamp(432 - camera.cy * scale, 864 - 720 * scale)
  $('#cam').style.transform = `translate(${x}px, ${y}px) scale(${scale})`
}

// ---------- The timeline ----------

const build = () => {
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } })
  gsap.config({ force3D: false })

  const cursor = $('#cursor')
  const arrow = $('#cursor .arrow')
  const ripple = $('#cursor .ripple')

  // --- Small verbs the scenes are written in ---

  const cam = (at, z, cx, cy, duration = 1.2) => tl.to(camera, { z, cx, cy, duration, ease: 'power3.inOut' }, at)
  painters.push(applyCamera)

  // Captions share one spot: each must be gone before the next comes in.
  const CAPTION_OUT = 0.35
  let captionFree = 0
  const caption = (from, to, title, note) => {
    if (from < captionFree)
      throw new Error(`"${title}" comes in at ${from}s, over a caption there until ${captionFree}s`)
    captionFree = to + CAPTION_OUT
    const el = make('div', 'caption', `<h2>${title}</h2><p>${note}</p>`)
    $('#captions').append(el)
    gsap.set(el, { y: 12, filter: 'blur(8px)' })
    tl.to(el, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.55 }, from)
    tl.to(
      el,
      {
        opacity: 0,
        y: -8,
        filter: 'blur(8px)',
        duration: CAPTION_OUT,
        ease: 'power2.in'
      },
      to
    )
  }

  const moveCursor = (at, point, duration = 0.8, ease = 'power2.inOut') =>
    tl.to(cursor, { x: point.x, y: point.y, duration, ease }, at)
  const press = (at) => tl.to(arrow, { scale: 0.82, duration: 0.09 }, at)
  const release = (at) => tl.to(arrow, { scale: 1, duration: 0.18 }, at)
  const click = (at) => {
    press(at)
    release(at + 0.11)
    tl.fromTo(
      ripple,
      { scale: 0.3, opacity: 0.7 },
      { scale: 1.5, opacity: 0, duration: 0.5, immediateRender: false },
      at
    )
  }

  // One page shows in the window at a time. A cut between two pages that look alike can't be seen.
  let showing = null
  const cut = (at, name) => {
    if (showing) tl.set(screens[showing].frame, { visibility: 'hidden' }, at)
    tl.set(screens[name].frame, { visibility: 'visible' }, at)
    showing = name
  }

  // The clip runs while the room plays, and holds while it's paused.
  let clipAt = null
  const play = (at) => {
    clipAt = at
    tl.set(clip, { playing: 1 }, at)
  }
  const pause = (at) => {
    tl.to(clip, { t: `+=${at - clipAt}`, duration: at - clipAt, ease: 'none' }, clipAt)
    tl.set(clip, { playing: 0 }, at)
    clipAt = null
  }

  /** Fades the window's page out, cuts to another, and fades it in: a change of place. */
  const dissolve = (at, name) => {
    tl.to('#cam', { opacity: 0, duration: 0.25, ease: 'power1.in' }, at - 0.25)
    cut(at, name)
    tl.to('#cam', { opacity: 1, duration: 0.4 }, at)
  }

  const scenes = {
    tl,
    cam,
    caption,
    moveCursor,
    press,
    release,
    click,
    cut,
    dissolve,
    play,
    pause,
    cursor
  }

  // --- Opening states ---

  applyCamera()
  gsap.set('#loading', { display: 'none' })
  gsap.set(['#win2', '#hood', '#outro', '#baton'], { autoAlpha: 0 })

  const home = homeScene(scenes, introScene(scenes, 0))
  const party = partyScene(scenes, home)
  const join = joinScene(scenes, party.end)
  const sync = syncScene(scenes, { started: party.started, end: join })
  const invite = inviteScene(scenes, sync)
  const chat = chatScene(scenes, invite)

  // The reel plays in the same window, which leaves with its last shot. The stack and the end card follow.
  const reel = reelScene(scenes, chat)
  const t = endScene(scenes, reel)

  // The room's film keeps playing to the end: the reel's rooms show it too.
  pause(t)
  for (const [screen, lines] of Object.entries(statusLines)) {
    swap(
      find(screen, '@chat-status'),
      lines.sort((a, b) => a[0] - b[0])
    )
  }

  // Hold the last frame.
  tl.to({}, { duration: 0.01 }, t)
  return tl
}

// ---------- 1. Intro: the sign-in page, full screen ----------

// The app's own emoji, as the sign-in page rains them.
const RAIN = ['🍿', '😂', '😭', '❤️', '😱', '🔥', '👀', '🥹', '💀', '✨']

/**
 * The sign-in page's emoji rain, worked out ahead of time so it plays the same on every render: circles under
 * gravity that land on the headline and the button, and on each other. `kick` is when signing in throws them up.
 */
const simulateRain = (shelves, { count, from, kick, until }) => {
  let seed = 11
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const STEP = 1 / 240
  const drops = Array.from({ length: count }, (_, index) => {
    // Seven for the first line, four for the second, five for the button.
    const target = [0, 1, 2, 0, 2, 0, 1, 0, 2, 0, 1, 2, 0, 1, 0, 2][index % 16]
    const shelf = shelves[target]
    return {
      shelf,
      emoji: RAIN[index % RAIN.length],
      radius: 15 + random() * 7,
      x: shelf.left + 20 + random() * (shelf.width - 40),
      y: -40 - random() * 60,
      vx: (random() - 0.5) * 40,
      vy: 0,
      angle: random() * 6,
      spin: (random() - 0.5) * 5,
      born: from + index * 0.11 + random() * 0.08,
      frames: []
    }
  })
  let kicked = false
  for (let now = 0, frame = 0; now <= until; now += STEP, frame++) {
    if (!kicked && now >= kick) {
      kicked = true
      for (const drop of drops) {
        drop.vy = -520 - random() * 380
        drop.vx = (random() - 0.5) * 520
        drop.spin = (random() - 0.5) * 14
        drop.flying = true
      }
    }
    for (const drop of drops) {
      if (now < drop.born) continue
      drop.vy += 1500 * STEP
      drop.x += drop.vx * STEP
      drop.y += drop.vy * STEP
      drop.angle += drop.spin * STEP
      // Land on a shelf's top edge; once thrown, they fall straight through.
      if (!drop.flying) {
        for (const shelf of [drop.shelf]) {
          const inside = drop.x > shelf.left - drop.radius * 0.4 && drop.x < shelf.right + drop.radius * 0.4
          if (inside && drop.vy > 0 && drop.y + drop.radius > shelf.top && drop.y + drop.radius < shelf.top + 26) {
            drop.y = shelf.top - drop.radius
            drop.vy *= -0.32
            drop.vx *= 0.7
            drop.spin *= 0.6
            if (Math.abs(drop.vy) < 26) drop.vy = 0
          }
        }
        for (const other of drops) {
          if (other === drop || now < other.born) continue
          const dx = drop.x - other.x
          const dy = drop.y - other.y
          const distance = Math.hypot(dx, dy)
          const reach = drop.radius + other.radius
          if (distance > 0 && distance < reach) {
            const push = (reach - distance) / 2
            drop.x += (dx / distance) * push
            drop.y += (dy / distance) * push * 0.5
            other.x -= (dx / distance) * push
            drop.vx += (dx / distance) * 14
            other.vx -= (dx / distance) * 14
          }
        }
      }
      if (frame % 4 === 0) drop.frames.push([drop.x, drop.y, drop.angle])
    }
  }
  return drops
}

const introScene = ({ tl, moveCursor, click, cut, cursor }, at) => {
  const win = $('#win')
  const screen = screens.login
  const doc = screen.doc
  const headline = $$('h1 span', doc)
  const sentence = $('p[data-reaction-layout]', doc)
  const button = $('button', doc)
  const label = $('span', button)

  cut(at, 'login')

  // Full screen: the window is scaled up over the stage, its corners square.
  gsap.set(win, { scale: 1.25, y: 56, borderRadius: 0 })

  // The page's own entrance: the headline rises, then the friends drop into the sentence with their own keyframes.
  gsap.set($('a', doc), { opacity: 0 })
  tl.to($('a', doc), { opacity: 1, duration: 0.6 }, at + 0.2)
  headline.forEach((line, index) => {
    gsap.set(line, {
      display: 'inline-block',
      opacity: 0,
      y: 46,
      filter: 'blur(14px)'
    })
    tl.to(
      line,
      {
        opacity: 1,
        y: 0,
        filter: 'blur(0px)',
        duration: 0.8,
        ease: 'power3.out'
      },
      at + beatAt(1) + index * BEAT
    )
  })
  gsap.set([sentence, button], { opacity: 0, y: 14 })
  tl.to(sentence, { opacity: 1, y: 0, duration: 0.6 }, at + beatAt(3))
  scrub(sentence, at + beatAt(3) - 0.3, Infinity, { hide: false })
  tl.to(button, { opacity: 1, y: 0, duration: 0.6 }, at + beatAt(4))

  // The rain, landing on the headline and the button.
  const shelves = [...headline, button].map((element) => {
    const rect = element.getBoundingClientRect()
    return {
      left: rect.left,
      right: rect.right,
      width: rect.width,
      top: rect.top + (element === button ? 0 : rect.height * 0.16)
    }
  })
  const signIn = at + beatAt(11)
  const leave = signIn + 3 * BEAT
  const drops = simulateRain(shelves, {
    count: 16,
    from: at + beatAt(5),
    kick: signIn + 0.05,
    until: leave + 1.2
  })
  const sky = make('div', '', '', doc)
  sky.style.cssText = 'position:absolute;inset:0;z-index:3;pointer-events:none;overflow:hidden'
  $('main', doc).append(sky)
  for (const drop of drops) {
    const el = make('span', '', drop.emoji, doc)
    el.style.cssText = `position:absolute;top:0;left:0;width:0;height:0;display:grid;place-items:center;font-size:${drop.radius * 2}px;line-height:1;will-change:transform`
    sky.append(el)
    painters.push((t) => {
      const frame = drop.frames[Math.min(drop.frames.length - 1, Math.floor((t - drop.born) * 60))]
      el.style.visibility = t < drop.born || !frame ? 'hidden' : 'visible'
      if (frame) el.style.transform = `translate(${frame[0]}px, ${frame[1]}px) rotate(${frame[2]}rad)`
    })
  }

  // Sign in: the button says so, and the rain jumps.
  gsap.set(cursor, { x: 880, y: 640 })
  tl.to(cursor, { opacity: 1, duration: 0.3 }, signIn - 1.4)
  moveCursor(signIn - 1.3, on(button, 0.62, 0.55), 1)
  tl.to(button, { backgroundColor: '#4752c4', duration: 0.15 }, signIn - 0.3)
  click(signIn)
  swap(label, [[signIn, '<span class="flex items-center gap-2.5 animate-status-in">Signed in</span>']])
  tl.to(cursor, { opacity: 0, duration: 0.25 }, signIn + 0.5)

  return leave
}

// ---------- 2. The library: browse, hover a title, open it, start a party ----------

const homeScene = ({ tl, cam, caption, moveCursor, click, cut, cursor }, at) => {
  const win = $('#win')
  const { doc } = screens.home
  const page = doc.scrollingElement
  const grid = page.scrollTop
  const card = find('home', '@show-card')
  const hover = card.children[1]

  // The sign-in page gives way to the library, as the window settles onto the stage.
  cut(at, 'home')
  tl.fromTo(screens.home.frame, { opacity: 0 }, { opacity: 1, duration: 0.5, immediateRender: false }, at)
  tl.set(screens.login.frame, { visibility: 'visible', zIndex: -1 }, at)
  tl.set(screens.login.frame, { visibility: 'hidden' }, at + 0.5)
  tl.to(win, { scale: 1, y: 0, borderRadius: 22, duration: 1.1, ease: 'power3.inOut' }, at - 0.15)

  caption(at + 0.7, at + 4.5, 'Pick something to watch', 'Movies and series, in one library')

  // The featured row counts down to its next title with the app's own keyframes.
  scrub($('.animate-fill', doc), at, Infinity, { hide: false })

  // Down to All titles.
  gsap.set(cursor, { x: 760, y: 560 })
  tl.set(cursor, { x: 760, y: 560 }, at)
  tl.to(cursor, { opacity: 1, duration: 0.3 }, at + 1.3)
  drive(tl, at + 2 * BEAT + 1, 1.4, (top) => (page.scrollTop = top), {
    to: grid,
    ease: 'power2.inOut'
  })

  // Hover Big Buck Bunny: its card grows into a preview, as it does under a real pointer.
  const overCard = at + 7 * BEAT
  moveCursor(overCard - 0.9, on($('img', card), 0.6, 0.6), 0.9)
  cam(overCard - 0.6, 1.25, 320, 288, 1.3)
  tl.set(card, { zIndex: 5 }, overCard)
  gsap.set(hover, { opacity: 0 })
  tl.to(hover, { opacity: 1, duration: 0.18 }, overCard + 0.15)
  drive(tl, overCard + 0.15, 0.3, (value) => (hover.style.scale = String(value)), { from: 0.86, to: 1 })

  // Click it: the details open over the page.
  const open = at + 11 * BEAT
  click(open)
  cut(open + 0.08, 'home-movie')
  const details = screens['home-movie'].doc
  const backdrop = $('div[role="presentation"]', details)
  const dialog = $('[role="dialog"]', details)
  gsap.set(backdrop, { opacity: 0 })
  gsap.set(dialog, { opacity: 0, y: 22, scale: 0.97 })
  tl.to(backdrop, { opacity: 1, duration: 0.2, ease: 'power1.inOut' }, open + 0.08)
  tl.to(dialog, { opacity: 1, duration: 0.2, ease: 'power1.inOut' }, open + 0.08)
  tl.to(dialog, { y: 0, scale: 1, duration: 0.3, ease: 'power1.inOut' }, open + 0.08)
  cam(open, 1.22, 640, 330, 1)

  // Start Party.
  const startButton = find('home-movie', 'button', 'Start Party')
  const go = at + 16 * BEAT
  moveCursor(open + 0.7, on(startButton, 0.55, 0.55), 0.9)
  tl.to(startButton, { filter: 'brightness(1.12)', duration: 0.15 }, go - 0.5)
  click(go)
  tl.to(startButton, { scale: 0.97, duration: 0.09, yoyo: true, repeat: 1 }, go)
  tl.to(cursor, { opacity: 0, duration: 0.2 }, go + 0.3)
  // It leaves on the click, so it's gone before the room's caption comes in.
  caption(at + 4.9, go, 'Open a title, start a party', 'One click and you have a room')

  return go + BEAT
}

// ---------- 3. The room: start a party, and share its code ----------

const DOTS =
  '<span class="inline-flex gap-0.75">' +
  [0, 0.15, 0.3]
    .map((delay) => `<i class="size-1 animate-busy-dot rounded-full bg-current" style="animation-delay:${delay}s"></i>`)
    .join('') +
  '</span>'

const statusLine = (icon, who, text) =>
  `<div class="flex min-w-0 animate-status-in items-center gap-1.75 whitespace-nowrap"><i class="fa flex-none text-10 leading-none ${icon}" aria-hidden="true"></i><span class="truncate"><b class="font-semibold text-white">${who}</b> ${text}</span></div>`

const typingLine = (who, verb = 'is typing') =>
  `<div class="flex min-w-0 animate-status-in items-center gap-1.75 whitespace-nowrap"><span class="inline-flex flex-none gap-0.75" aria-hidden="true">${[
    0, 0.15, 0.3
  ]
    .map(
      (delay) =>
        `<i class="animate-typing-dot rounded-full size-1.25 bg-neutral-400" style="animation-delay:${delay}s"></i>`
    )
    .join('')}</span><span class="truncate"><b class="font-semibold text-white">${who}</b> ${verb}</span></div>`

const joinedLine = (name, avatar, lead, kicker) =>
  `<div class="flex min-w-0 animate-status-in items-center gap-1.75 whitespace-nowrap"><img src="../../ui/src/assets/login/${avatar}" alt="" class="inline-flex items-center justify-center overflow-hidden rounded-full size-4 flex-none"><span class="truncate"><b class="font-semibold text-white">${name}</b> ${lead} <span class="text-pink-300">${kicker}</span></span></div>`

// The app's neutral-700 and neutral-800, in a form GSAP can tween.
const N700 = '#433c39'
const N800 = '#2a2523'

const partyScene = ({ tl, cam, caption, moveCursor, click, dissolve, play, cursor }, at) => {
  const win = $('#win')
  const end = at + 10 * BEAT

  // Into the room, and the film starts.
  tl.set(camera, { z: 1, cx: 640, cy: 360 }, at)
  dissolve(at, 'room-alone')
  play(at)
  caption(at + 0.5, end - 0.4, 'Start a party', 'Your own room, with a code to share')

  // The room's code sits at the top of the chat. Copying it ticks, as in the app.
  const code = find('room-alone', 'button[aria-label^="Copy party code"]')
  const cell = $('span', code)
  const tick = make('i', 'fa fa-check text-emerald-300 [grid-area:1/1]', '', screens['room-alone'].doc)
  cell.append(tick)
  gsap.set(tick, { opacity: 0, scale: 0.4 })
  const copy = at + 5 * BEAT
  tl.set(cursor, { x: 840, y: 330 }, at)
  tl.to(cursor, { opacity: 1, duration: 0.3 }, at + 0.8)
  cam(at + 0.9, 1.3, 1010, 250, 1.3)
  moveCursor(at + 1.2, on(code, 0.4, 0.6), 1)
  tl.to(code, { backgroundColor: N700, duration: 0.15 }, copy - 0.3)
  click(copy)
  tl.to(cell.firstElementChild, { opacity: 0, scale: 0.4, duration: 0.12, ease: 'power1.in' }, copy + 0.02)
  tl.to(tick, { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(2.6)' }, copy + 0.12)

  // The code is what gets handed over: it fills the stage as Kier's screen leaves, and Joyce's comes up behind it.
  const hand = copy + 0.5
  gsap.set('#baton', { scale: 0.7, filter: 'blur(14px)' })
  tl.to(cursor, { opacity: 0, duration: 0.2 }, hand - 0.1)
  tl.to(win, { opacity: 0, scale: 0.95, filter: 'blur(10px)', duration: 0.45, ease: 'power2.in' }, hand)
  tl.to('#baton', { autoAlpha: 1, scale: 1, filter: 'blur(0px)', duration: 0.6, ease: 'expo.out' }, hand + 0.25)
  tl.to('#baton', { autoAlpha: 0, scale: 1.12, filter: 'blur(12px)', duration: 0.4, ease: 'power2.in' }, end - 0.35)

  return { started: at, end }
}

// The app's emerald-300 at 40%: the code's boxes once the room is found.
const FOUND = 'rgba(94, 233, 181, 0.4)'

/** Joyce's screen: Join Party, the six digits, the room they find, and in. Returns when she's in. */
const joinScene = ({ tl, cam, caption, moveCursor, click, cut, cursor }, at) => {
  const win = $('#win')
  const home = screens['joyce-home'].doc
  const doc = screens['joyce-join'].doc
  const shown = at - 0.3

  cut(shown, 'joyce-home')
  tl.set(camera, { z: 1, cx: 640, cy: 360 }, shown)
  tl.to(win, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.6, ease: 'power3.out' }, shown)
  for (const fill of [$('.animate-fill', home), $('.animate-fill', doc)]) {
    if (fill) scrub(fill, shown, Infinity, { hide: false })
  }
  caption(at + 0.3, at + 5.9, 'Joyce joins with the code', 'Six digits, and a look at the room first')

  // Join Party, in the header.
  const joinParty = find('joyce-home', 'button', 'Join Party')
  const open = at + 3 * BEAT
  tl.set(cursor, { x: 760, y: 300 }, shown)
  tl.to(cursor, { opacity: 1, duration: 0.3 }, at + 0.2)
  moveCursor(at + 0.4, on(joinParty, 0.5, 0.6), 0.9)
  tl.to(joinParty, { filter: 'brightness(1.12)', duration: 0.15 }, open - 0.3)
  click(open)

  // Everything is measured as the page was photographed, before the film takes it back to the start.
  const backdrop = $('div[role="presentation"][class*="bg-black"]', doc)
  const dialog = $('[role="dialog"]', doc)
  const digits = $$('.group\\/code span.grid', doc)
  const preview = $('[aria-label="Watch party preview"]', doc).parentElement.parentElement
  const join = $$('button', dialog).find((button) => button.textContent.includes('Join'))
  const height = preview.offsetHeight
  const overJoin = on(join, 0.5, 0.55)
  const rest = on(digits[5], 0.6, 2.1)

  cut(open + 0.08, 'joyce-join')
  gsap.set(backdrop, { opacity: 0 })
  gsap.set(dialog, { opacity: 0, scale: 0.97 })
  tl.to(backdrop, { opacity: 1, duration: 0.2, ease: 'power1.inOut' }, open + 0.08)
  tl.to(dialog, { opacity: 1, scale: 1, duration: 0.25, ease: 'power1.inOut' }, open + 0.08)
  cam(open, 1.35, 640, 240, 1)
  moveCursor(open + 0.25, rest, 0.6)

  // The digits go in one at a time. With the sixth, the room is found: the boxes turn, and its preview opens.
  const typed = open + 0.9
  const found = typed + 5 * 0.17 + 0.3
  digits.forEach((digit, index) => {
    const text = digit.textContent
    digit.textContent = ''
    swap(digit, [[typed + index * 0.17, text]])
  })
  gsap.set(digits, { borderColor: N700 })
  tl.to(digits, { borderColor: FOUND, duration: 0.2 }, found)
  gsap.set(preview, { height: 0, opacity: 0, overflow: 'hidden' })
  tl.to(preview, { height, opacity: 1, duration: 0.42, ease: 'power3.out' }, found + 0.05)
  gsap.set(join, { opacity: 0.5 })
  tl.to(join, { opacity: 1, duration: 0.2 }, found)

  // In.
  const go = at + 11 * BEAT
  moveCursor(go - 1, overJoin, 0.7)
  tl.to(join, { filter: 'brightness(1.12)', duration: 0.15 }, go - 0.3)
  click(go)
  tl.to(join, { scale: 0.97, duration: 0.09, yoyo: true, repeat: 1 }, go)
  tl.to(cursor, { opacity: 0, duration: 0.2 }, go + 0.25)

  return go + BEAT
}

// ---------- 4. Two screens, one room: pause, rewind and play land on both ----------

const flashMarkup = (icon) =>
  `<div class="pointer-events-none absolute top-[calc(50%-60px)] left-[calc(50%-60px)] z-(--zindex-player-state-buffered-indicator) hidden size-30 animate-fade-out items-center justify-center rounded-full bg-black/75 text-5xl leading-none text-white opacity-0 select-none lg:flex"><i class="fa ${icon}"></i></div>`

/** The ▶ or ❚❚ the player flashes in the middle of the picture, with its own keyframes. */
const flash = (screen, at, icon) => {
  const holder = make('div', '', flashMarkup(icon), screens[screen].doc)
  find(screen, '@video-pane').append(holder)
  scrub(holder, at, at + 0.4)
}

/** Hides every chat message in a page, and returns them in order for the film to bring in. */
const holdMessages = (screen) => {
  const messages = all(screen, '@chat-message')
  const groups = all(screen, '@chat-group')
  const times = all(screen, '@chat-time')
  for (const node of [...messages, ...groups, ...times]) gsap.set(node, { display: 'none' })
  return messages
}

/** Someone's face in a room's row of faces, by their picture. */
const face = (screen, avatar) =>
  $$('[data-testid="chat-canopy"] [data-testid="avatar"]', screens[screen].doc).find((image) =>
    image.src.includes(avatar)
  ).parentElement

/** A face pops into Kier's row, and the status line says who. The face is out of the picture until then. */
const arrive = (tl, at, avatar, line) => {
  tl.from(face('room', avatar), { scale: 0, opacity: 0, duration: 0.4, ease: 'back.out(2)' }, at)
  status('room', at, line)
}

const syncScene = ({ tl, caption, moveCursor, click, dissolve, play, pause, cursor }, party) => {
  const win = $('#win')
  const win2 = $('#win2')
  const kier = screens.room.doc

  // Back on Kier's screen: Joyce is in, and the room is two. Mira isn't here yet, on either screen.
  const joined = party.end
  const at = joined + 3 * BEAT
  dissolve(joined, 'room')
  tl.set(camera, { z: 1, cx: 640, cy: 360 }, joined)
  status('room', 0, statusLine('fa-play text-pink-500', 'You', 'pressed play'))
  arrive(tl, joined + 0.35, 'memoji-1', joinedLine('Joyce', 'memoji-1.webp', 'just joined.', 'We are so back.'))
  gsap.set(face('room-joyce', 'memoji-3'), { display: 'none' })
  status('room', at + 2, statusLine('fa-play text-pink-500', 'You', 'pressed play'))
  status('room-joyce', 0, statusLine('fa-play text-pink-500', 'Kier', 'pressed play'))

  const chrome = $('[data-testid="player-chrome"]', kier)
  const lane = $('[class*="container-type"]', kier)
  gsap.set(chrome, { opacity: 0 })
  lane.style.bottom = '0px'
  for (const float of [...all('room', '@reaction-float'), ...all('room-joyce', '@reaction-float')]) float.remove()

  // Kier's window makes room for Joyce's.
  const SMALL = 0.58
  gsap.set(win2, { scale: SMALL, x: 458, y: 16 })
  tl.to(win, { scale: SMALL, x: -458, y: 16, duration: 1.1, ease: 'power3.inOut' }, at - 0.2)
  tl.set(screens['room-joyce'].frame, { visibility: 'visible' }, at)
  tl.fromTo(
    win2,
    { autoAlpha: 0, x: 620 },
    {
      autoAlpha: 1,
      x: 458,
      duration: 1,
      ease: 'power3.out',
      immediateRender: false
    },
    at + 0.15
  )
  tl.to('.seat', { opacity: 1, duration: 0.5, stagger: 0.12 }, at + 0.7)
  caption(at + 0.6, at + 10.4, 'Everyone stays in sync', 'Pause, rewind and play land on every screen')

  // Kier's pointer brings his controls up.
  const toggle = $('[data-testid="player-actions"] button', kier)
  const rewind = $('button[aria-label="Rewind by 10 seconds"]', $('[data-testid="player-actions"]', kier))
  tl.set(cursor, { x: 520, y: 380, scale: 1.6 }, at)
  tl.to(cursor, { opacity: 1, duration: 0.3 }, at + 1.6)
  tl.to(chrome, { opacity: 1, duration: 0.15 }, at + 1.9)
  moveCursor(at + 1.8, on(toggle), 1)

  // What each room's status line says, large, under its window.
  const callout = (id, when, until, html) => {
    const el = make('span', '', html)
    $(id).append(el)
    gsap.set(el, { opacity: 0, y: 10 })
    tl.to(el, { opacity: 1, y: 0, duration: 0.35 }, when)
    tl.to(el, { opacity: 0, y: -8, duration: 0.2, ease: 'power2.in' }, until - 0.2)
  }

  // Pause.
  const stop = at + 6 * BEAT
  click(stop)
  pause(stop)
  const watched = stop - party.started
  const pausedAt = short(CLIP_STARTS + watched)
  flash('room', stop, 'fa-pause')
  flash('room-joyce', stop + 0.12, 'fa-pause')
  status('room', stop, statusLine('fa-pause', 'You', `paused at ${pausedAt}`))
  status('room-joyce', stop + 0.12, statusLine('fa-pause', 'Kier', `paused at ${pausedAt}`))
  callout('#callout1', stop + 0.1, stop + 5 * BEAT, `<i>❚❚</i><span><b>You</b> paused at ${pausedAt}</span>`)
  callout('#callout2', stop + 0.22, stop + 5 * BEAT, `<i>❚❚</i><span><b>Kier</b> paused at ${pausedAt}</span>`)

  // Rewind ten seconds: both pictures jump back together.
  const back = stop + 5 * BEAT
  moveCursor(stop + 0.9, on(rewind), 0.7)
  click(back)
  tl.set(clip, { t: '-=10' }, back)
  const backTo = short(CLIP_STARTS + watched - 10)
  status('room', back, statusLine('fa-backward', 'You', `jumped back to ${backTo}`))
  status('room-joyce', back + 0.12, statusLine('fa-backward', 'Kier', `jumped back to ${backTo}`))
  callout('#callout1', back + 0.05, back + 5 * BEAT, `<i>◀◀</i><span><b>You</b> jumped back to ${backTo}</span>`)
  callout('#callout2', back + 0.17, back + 5 * BEAT, `<i>◀◀</i><span><b>Kier</b> jumped back to ${backTo}</span>`)

  // Play.
  const resume = back + 5 * BEAT
  moveCursor(back + 0.8, on(toggle), 0.7)
  click(resume)
  play(resume)
  flash('room', resume, 'fa-play')
  flash('room-joyce', resume + 0.12, 'fa-play')
  callout('#callout1', resume + 0.05, resume + 4 * BEAT, '<i>▶</i><span><b>You</b> pressed play</span>')
  callout('#callout2', resume + 0.17, resume + 4 * BEAT, '<i>▶</i><span><b>Kier</b> pressed play</span>')
  status('room', resume, statusLine('fa-play text-pink-500', 'You', 'pressed play'))
  status('room-joyce', resume + 0.12, statusLine('fa-play text-pink-500', 'Kier', 'pressed play'))

  // Back to one window.
  const merge = resume + 4 * BEAT
  tl.to(cursor, { opacity: 0, duration: 0.2 }, resume + 0.8)
  tl.to(chrome, { opacity: 0, duration: 0.15 }, resume + 1.2)
  tl.to('.seat', { opacity: 0, duration: 0.3 }, merge - 0.3)
  tl.to(win2, { autoAlpha: 0, x: 620, duration: 0.7, ease: 'power3.in' }, merge - 0.2)
  tl.to(win, { scale: 1, x: 0, y: 0, duration: 1.1, ease: 'power3.inOut' }, merge - 0.1)
  tl.set(cursor, { scale: 1 }, merge)

  return merge + 2 * BEAT
}

// ---------- 5. An invitation: a pill on Mira's screen, opened, accepted, and carried into the room ----------

const inviteScene = ({ tl, cam, caption, moveCursor, click, cut, dissolve, cursor }, at) => {
  const from = at + BEAT
  const home = screens['mira-home'].doc
  const doc = screens['mira-invite'].doc
  const pill = $('[data-testid="invitation-popup"]', home)
  const respond = $('[data-testid="invitation-line"] button', home)
  const card = $('[data-testid="invitation-card"]', doc)
  const body = $('[data-testid="invitation-content"]', doc)
  const accept = $$('button', body).find((button) => button.textContent.includes('Accept'))

  // Everything is measured as the pages were photographed, before the film takes them back to the start.
  const overRespond = on(respond, 0.5, 0.6)
  const overAccept = on(accept, 0.5, 0.55)
  const closed = $('[data-testid="invitation-card"]', home).getBoundingClientRect()
  const opened = { width: card.offsetWidth, height: card.offsetHeight }

  // After Accept: the pill that says she's joining, and the toast where it comes to rest over her room's picture.
  const joiningCard = $('[data-testid="invitation-card"]', screens['mira-joining'].doc)
  const joiningBody = $('[data-testid="invitation-body"]', screens['mira-joining'].doc)
  const joiningPill = { width: joiningCard.offsetWidth, height: joiningCard.offsetHeight }
  const toast = $('[data-testid="invitation-popup"]', screens['mira-room'].doc)
  const toastCard = $('[data-testid="invitation-card"]', toast)
  const docked = {
    left: parseFloat(toast.style.left),
    bottom: parseFloat(toast.style.bottom),
    width: toastCard.offsetWidth
  }

  dissolve(from, 'mira-home')
  tl.set(camera, { z: 1, cx: 640, cy: 360 }, from)
  for (const fill of [$('.animate-fill', home), $('.animate-fill', doc)]) {
    if (fill) scrub(fill, from, Infinity, { hide: false })
  }
  caption(from + 0.3, from + 11 * BEAT + 0.2, 'Mira gets an invite', 'It finds her wherever she is in Careflix')

  // The pill comes up from the foot of her screen, the way the app brings it in, and waits to be read.
  const up = from + 2 * BEAT
  gsap.set(pill, { yPercent: 170, opacity: 0 })
  tl.to(pill, { opacity: 1, duration: 0.3 }, up)
  tl.to(pill, { yPercent: 0, duration: 0.55, ease: 'back.out(1.4)' }, up)
  cam(up + 0.2, 1.5, 640, 600, 1.2)
  tl.set(cursor, { x: 880, y: 470 }, from)
  tl.to(cursor, { opacity: 1, duration: 0.3 }, up + 0.6)

  // Respond: the same pill grows into a card, with the room inside.
  const open = from + 6 * BEAT
  moveCursor(up + 0.8, overRespond, 0.9)
  tl.to(respond, { filter: 'brightness(1.12)', duration: 0.15 }, open - 0.3)
  click(open)
  cut(open + 0.06, 'mira-invite')
  gsap.set(card, { width: closed.width, height: closed.height, borderRadius: 20 })
  gsap.set(body, { opacity: 0, y: 8 })
  tl.to(card, { ...opened, borderRadius: 16, duration: 0.5, ease: 'power3.out' }, open + 0.06)
  tl.to(body, { opacity: 1, y: 0, duration: 0.35 }, open + 0.22)
  // Close on the card, as low as the page lets the camera go (so its next move starts at once, not held by the edge).
  const CLOSE = 1.35
  cam(open, CLOSE, 640, 720 - 360 / CLOSE, 0.9)
  moveCursor(open + 0.3, { x: overAccept.x + 190, y: overAccept.y - 70 }, 0.6)

  // Accept: the card folds back into a pill that says she's joining. The camera stays on it.
  const yes = from + 11 * BEAT
  moveCursor(yes - 1, overAccept, 0.7)
  tl.to(accept, { filter: 'brightness(1.12)', duration: 0.15 }, yes - 0.3)
  click(yes)
  tl.to(accept, { scale: 0.96, duration: 0.09, yoyo: true, repeat: 1 }, yes)
  tl.to(cursor, { opacity: 0, duration: 0.2 }, yes + 0.25)
  cut(yes + 0.08, 'mira-joining')
  gsap.set(joiningCard, { ...opened, borderRadius: 16 })
  gsap.set(joiningBody, { opacity: 1 })
  tl.to(joiningCard, { ...joiningPill, borderRadius: 20, duration: 0.5, ease: 'power3.out' }, yes + 0.08)
  tl.to(joiningBody, { opacity: 0, duration: 0.25 }, yes + 0.08)
  caption(yes + 0.6, yes + 7 * BEAT - 0.3, "Accept, and she's in", 'The invite follows her into the room')

  // Her room comes up under it. The same toast flies to the top of the picture, says who she's with, and lifts
  // away; the camera pans up the page with it.
  const enter = yes + 2 * BEAT
  cam(enter, CLOSE, docked.left, 360 / CLOSE, 1)
  const mine = screens['mira-room']
  gsap.set(mine.frame, { zIndex: 2, opacity: 0 })
  tl.set(mine.frame, { visibility: 'visible' }, enter)
  tl.to(mine.frame, { opacity: 1, duration: 0.3, ease: 'none' }, enter)
  cut(enter + 0.3, 'mira-room')
  toast.style.transition = 'none'
  gsap.set(toast, { left: 640, bottom: 20 })
  gsap.set(toastCard, { width: joiningPill.width })
  tl.to(toastCard, { width: docked.width, duration: 0.5, ease: 'power3.out' }, enter + 0.1)
  tl.to(toast, { left: docked.left, bottom: docked.bottom, duration: 0.7, ease: 'power3.out' }, enter + 0.2)
  const leave = enter + 4 * BEAT
  tl.to(toast, { opacity: 0, y: -10, duration: 0.45 }, leave)

  // And from Kier's seat: the room is three.
  const back = leave + BEAT
  dissolve(back, 'room')
  tl.set(camera, { z: 1, cx: 640, cy: 360 }, back)
  arrive(tl, back + 0.35, 'memoji-3', joinedLine('Mira', 'memoji-3.webp', 'is here.', 'Game on.'))

  return back + 2 * BEAT
}

// ---------- 6. Chat and reactions ----------

const FLOAT_EASES = ['cubic-bezier(.22,.61,.36,1)', 'cubic-bezier(.33,.7,.4,1)', 'cubic-bezier(.17,.5,.3,1)']
let floatSeed = 5
const floatRandom = () => (floatSeed = (floatSeed * 16807) % 2147483647) / 2147483647

/** A reaction floating up a room's picture: the app's own element, classes and keyframes, on a path picked like the app's. */
const float = (screen, at, emoji, name) => {
  const between = (a, b) => a + floatRandom() * (b - a)
  const side = floatRandom() < 0.5 ? -1 : 1
  const duration = between(2.6, 3.6)
  const style = `--x:${floatRandom()};--d:${duration}s;--rise:${between(50, 75)};--size:${between(26, 34)}px;--drift:${side * between(8, 22)}px;--drift-end:${-side * between(0, 16)}px;--tilt:${side * between(0, 6)}deg;--ease:${FLOAT_EASES[Math.floor(floatRandom() * 3)]}`
  const el = make(
    'div',
    'absolute right-[calc(24px+var(--x)*min(260px,35cqw))] bottom-4.5 animate-reaction',
    `<span class="flex animate-reaction-drift flex-col items-center"><span class="block animate-reaction-pop text-(length:--size) leading-none drop-shadow-[0_3px_8px_#0008]">${emoji}</span><span class="mt-1.25 max-w-30 animate-reaction-name truncate rounded-full bg-white px-2.25 py-0.75 text-11 leading-tight font-bold text-neutral-950 shadow-[0_3px_10px_-2px_#0008]">${name}</span></span>`,
    screens[screen].doc
  )
  el.style.cssText = style
  $('[class*="container-type"]', screens[screen].doc).append(el)
  scrub(el, at, at + duration)
}

const chatScene = ({ tl, cam, caption, moveCursor, click, cursor }, at) => {
  const { doc } = screens.room
  const messages = holdMessages('room')
  holdMessages('room-joyce')

  /** Brings a message in, with whatever it needs around it: its group, and the time above the first one. */
  const say = (index, when) => {
    const message = messages[index]
    const group = message.closest('[data-testid="chat-group"]')
    const before = group.previousElementSibling
    for (const node of [before?.matches('[data-testid="chat-time"]') ? before : null, group, message]) {
      if (node && !node.dataset.said) {
        node.dataset.said = '1'
        tl.set(node, { display: '' }, when)
      }
    }
    tl.from(message, { opacity: 0, y: 10, duration: 0.3, immediateRender: false }, when)
  }

  cam(at - 0.6, 1.16, 820, 420, 1.3)
  caption(at + 0.2, at + 6.5, 'Chat while you watch', 'See who is typing, and what the room just did')

  const composer = $('textarea', doc)
  const field = make('div', composer.className, '', doc)
  field.style.cssText = 'display:none;white-space:pre-wrap'
  composer.after(field)
  const sendButton = $('button[aria-label="Send message"]', doc)

  /** Kier types into the composer and sends: the field fills a letter at a time, then empties as the message lands. */
  const write = (index, from, sent) => {
    tl.set(composer, { display: 'none' }, from)
    tl.set(field, { display: 'block' }, from)
    tl.set(field, { display: 'none' }, sent)
    tl.set(composer, { display: '' }, sent)
    type(field, messages[index].textContent, from, sent - 0.35, { keep: sent })
    tl.to(sendButton, { scale: 0.88, duration: 0.08, yoyo: true, repeat: 1 }, sent - 0.05)
    say(index, sent)
  }

  // The conversation, in step with the picture. Typing shows in the status line, then gives way to what the room last did.
  const typing = (who, from, until) => {
    status('room', from, typingLine(who))
    status('room', until, statusLine('fa-play text-pink-500', 'You', 'pressed play'))
  }
  typing('Joyce', at + 0.4, at + 3 * BEAT)
  typing('Mira', at + 4 * BEAT, at + 7 * BEAT)
  typing('Joyce', at + 11 * BEAT + 0.2, at + 15 * BEAT)
  typing('Mira', at + 19 * BEAT, at + 21 * BEAT)
  say(0, at + 3 * BEAT)
  say(1, at + 7 * BEAT)
  write(2, at + 8 * BEAT, at + 11 * BEAT)
  say(3, at + 13 * BEAT)
  say(4, at + 15 * BEAT)

  // Reactions: friends' float up the picture with their names, and Kier's own go up as "You".
  const reactAt = at + 14 * BEAT
  caption(at + 6.9, at + 14.2, 'React in the moment', 'Emoji float up the picture, for everyone')
  cam(reactAt - 0.4, 1.3, 900, 470, 1.3)
  const button = (emoji) => $(`button[aria-label="React with ${emoji}"]`, doc)
  const tap = (emoji, when) => {
    click(when)
    tl.fromTo(
      $('span', button(emoji)),
      { scale: 1 },
      {
        scale: 0.82,
        duration: 0.08,
        yoyo: true,
        repeat: 1,
        immediateRender: false
      },
      when
    )
    float('room', when + 0.04, emoji, 'You')
  }
  tl.set(cursor, { x: 1050, y: 560 }, reactAt - 1)
  tl.to(cursor, { opacity: 1, duration: 0.3 }, reactAt - 0.6)
  float('room', reactAt, '❤️', 'Joyce')
  float('room', reactAt + 0.45, '😭', 'Mira')
  moveCursor(reactAt - 0.5, on(button('❤️')), 0.8)
  tl.to($('span', button('❤️')), { scale: 1.3, duration: 0.25, ease: 'back.out(2)' }, reactAt + 0.3)
  tap('❤️', reactAt + 2 * BEAT)
  tap('❤️', reactAt + 2 * BEAT + 0.3)
  float('room', reactAt + 3 * BEAT, '❤️', 'Joyce')
  tl.to($('span', button('❤️')), { scale: 1, duration: 0.2 }, reactAt + 4 * BEAT)

  // The three rodents show up.
  say(5, at + 21 * BEAT)
  write(6, at + 21 * BEAT + 0.2, at + 24 * BEAT)
  float('room', at + 22 * BEAT, '👀', 'Joyce')
  float('room', at + 23 * BEAT, '😱', 'Mira')
  moveCursor(at + 22 * BEAT, on(button('😂')), 0.7)
  tl.to($('span', button('😂')), { scale: 1.3, duration: 0.25, ease: 'back.out(2)' }, at + 23 * BEAT + 0.2)
  tap('😂', at + 25 * BEAT)
  tap('😂', at + 25 * BEAT + 0.28)
  tap('😂', at + 25 * BEAT + 0.56)
  float('room', at + 25 * BEAT + 0.2, '😂', 'Joyce')
  float('room', at + 26 * BEAT, '😂', 'Mira')
  float('room', at + 26 * BEAT + 0.3, '😱', 'Joyce')
  float('room', at + 27 * BEAT, '😂', 'Mira')
  tl.to(cursor, { opacity: 0, duration: 0.25 }, at + 27 * BEAT)

  return at + 30 * BEAT
}

// ---------- 7. The reel: the small things, in quick close-ups ----------

/** The box around some elements, in their page's pixels, with room to breathe. */
const around = (elements, pad = 16) => {
  const rects = [].concat(elements).map((element) => element.getBoundingClientRect())
  const left = Math.max(0, Math.min(...rects.map((rect) => rect.left)) - pad)
  const top = Math.max(0, Math.min(...rects.map((rect) => rect.top)) - pad)
  const right = Math.min(1280, Math.max(...rects.map((rect) => rect.right)) + pad)
  const bottom = Math.min(720, Math.max(...rects.map((rect) => rect.bottom)) + pad)
  return { x: left, y: top, w: right - left, h: bottom - top }
}

/** Where the camera stands to fit `box` in the window, the box taking up `fill` of it. */
const fitView = (box, fill = 0.9) => ({
  z: Math.max(1, Math.min((1280 * fill) / box.w, (720 * fill) / box.h)),
  cx: box.x + box.w / 2,
  cy: box.y + box.h / 2
})

/**
 * Plays the reel on `tl` from `from`: the same window as the rest of the film, in hard cuts, the camera already
 * close on each small thing. Returns when it ends.
 */
const reelScene = ({ tl, cut, cursor, moveCursor, click }, from) => {
  let t = from

  /**
   * One shot: the window cuts to the page `name` with the camera where `look` says, and `play` does the rest.
   * `look` gives the camera's `view`, and a `push` ({ at, duration, view }) if it moves in during the shot. In
   * `play`, `at(seconds)` is a time in the shot, and `cur` is the window's pointer.
   *
   * A part that comes in after the cut must be hidden from the shot's first frame (`gsap.set`, or a plain
   * `tl.from`), never with `immediateRender: false`: that shows it, drops it, and brings it in a second time.
   */
  const shot = (name, beats, label, look, play) => {
    const start = t
    const length = beats * BEAT
    const at = (seconds) => start + seconds
    const doc = screens[name].doc
    const { view, push } = look(doc)

    cut(start, name)
    tl.set(cursor, { opacity: 0 }, start)
    // The camera makes one move and then holds still. A slow drift after it makes small text shimmer, and reads
    // as the move not quite finishing.
    if (push) {
      tl.set(camera, view, start)
      tl.to(camera, { ...push.view, duration: push.duration, ease: 'power3.inOut' }, at(push.at))
    } else {
      // It lands a little tight and settles.
      tl.fromTo(
        camera,
        { ...view, z: view.z * 1.1 },
        { ...view, duration: 0.45, ease: 'expo.out', immediateRender: false },
        start
      )
    }

    const title = make('h2', 'reel-label', label)
    $('#reel').append(title)
    tl.fromTo(
      title,
      { y: 18, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.3, ease: 'expo.out', immediateRender: false },
      start
    )
    tl.set(title, { opacity: 0 }, start + length)
    tl.fromTo('#reel-flash', { opacity: 0.2 }, { opacity: 0, duration: 0.3, immediateRender: false }, start)

    play({
      at,
      doc,
      cur: {
        show: (seconds, point) => tl.set(cursor, { ...point, opacity: 1 }, at(seconds)),
        move: (seconds, point, duration = 0.3) => moveCursor(at(seconds), point, duration),
        click: (seconds) => click(at(seconds))
      },
      find: (selector) => $(selector, doc),
      all: (selector) => $$(selector, doc)
    })
    t += length
  }

  tl.set('#reel', { visibility: 'visible' }, from)
  gsap.set('#reel-note', { opacity: 0 })
  tl.to('#reel-note', { opacity: 1, duration: 0.3 }, from)

  // Inviting from the room: the button thinks, the invite goes, and she joins. Three pages, cut as one.
  const miraIn = (page) =>
    $$('[data-testid="invite-person"]', page).find((person) => person.textContent.includes('Mira'))
  shot(
    'room-invite',
    6,
    'Or invite them from the room',
    (doc) => {
      // The whole panel first, then in on her row.
      const panel = around([$('[data-testid="invite-heading"]', doc), ...$$('[data-testid="invite-person"]', doc)], 0)
      const row = on(miraIn(doc))
      const view = fitView(panel, 0.92)
      // Starting on the page's top edge, not past it: the camera is free to move down from the first frame.
      view.cy = Math.max(view.cy, 360 / view.z)
      return { view, push: { at: 0.1, duration: 0.9, view: { z: 1.8, cx: row.x, cy: row.y } } }
    },
    ({ at, cur, doc }) => {
      const sent = screens['room-invite-sent']
      const joined = screens['room-invite-joined']
      const mira = miraIn(doc)
      const action = $('[data-testid="invite-action"]', mira)
      const send = 1
      cur.show(0.15, on(action, -1.6, 2.4))
      cur.move(0.35, on(action), 0.45)
      tl.to(mira, { backgroundColor: N800, duration: 0.12 }, at(0.6))
      tl.to(action, { backgroundColor: N700, duration: 0.12 }, at(0.6))
      cur.click(send)
      swap(action, [[at(send + 0.05), `<span class="absolute inset-0 grid place-items-center">${DOTS}</span>`]])
      cur.move(send + 0.3, on(action, -0.4, 2.2), 0.6)

      // Invited.
      const invited = miraIn(sent.doc)
      cut(at(send + 0.7), 'room-invite-sent')
      tl.from(
        $('[data-testid="invite-action"] > *', invited) ?? $('[data-testid="invite-action"]', invited),
        { opacity: 0, filter: 'blur(3px)', duration: 0.28 },
        at(send + 0.7)
      )
      tl.from($('small', invited), { opacity: 0, y: 4, duration: 0.3 }, at(send + 0.7))

      // Joined. The page was photographed as the word was on its way in; the film finishes the move.
      cut(at(send + 1.4), 'room-invite-joined')
      tl.to($('.text-emerald-300', miraIn(joined.doc)), { opacity: 1, y: 0, duration: 0.3 }, at(send + 1.45))
    }
  )

  // Chat closed: messages and what the room does show over the corner of the picture instead.
  shot(
    'reel-closed',
    5,
    'Chat closed? The room shows over the picture',
    () => ({ view: { z: 1.5, cx: 427, cy: 480 } }),
    ({ at, all }) => {
      all('[role="log"] > div').forEach((line, index) => {
        const height = line.offsetHeight
        gsap.set(line, { height: 0, opacity: 0 })
        tl.to(line, { height, duration: 0.3, ease: 'power3.out' }, at(0.25 + index * 0.45))
        tl.to(line, { opacity: 1, duration: 0.25 }, at(0.3 + index * 0.45))
      })
    }
  )

  // The bell: how much of the room shows over the picture.
  shot(
    'reel-activity',
    3,
    'Choose how much of it you see',
    (doc) => ({ view: fitView(around($('[role="menu"]', doc), 0), 0.8) }),
    ({ at, cur, find, all }) => {
      const menu = find('[role="menu"]')
      const options = all('[role="menuitemradio"]')
      gsap.set(menu, { transformOrigin: '90% 100%' })
      tl.fromTo(
        menu,
        { scale: 0.6, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          duration: 0.5,
          ease: 'expo.out',
          immediateRender: false
        },
        at(0)
      )
      cur.show(0.3, on(options[0], 0.8, 0.5))
      cur.move(0.5, on(options[1], 0.8, 0.5), 0.3)
      tl.to(options[1], { backgroundColor: N800, duration: 0.12 }, at(0.65))
      cur.move(0.95, on(options[2], 0.8, 0.5), 0.3)
      tl.to(options[1], { backgroundColor: 'rgba(0,0,0,0)', duration: 0.12 }, at(1.1))
      tl.to(options[2], { backgroundColor: N800, duration: 0.12 }, at(1.1))
    }
  )

  // A series: its seasons and episodes, and the room you already have for it. The camera goes down with the scroll.
  shot(
    'reel-series',
    4,
    'Series, an episode at a time',
    () => ({
      view: { z: 1.12, cx: 640, cy: 330 },
      push: { at: 0.5, duration: 1.1, view: { z: 1.4, cx: 640, cy: 422 } }
    }),
    ({ at, cur, find, all }) => {
      const scroller = find('[data-testid="modal-overlay"]')
      const cards = all('[role="tabpanel"] button, [role="tabpanel"] article, [role="tabpanel"] li').slice(0, 3)
      drive(tl, at(0.5), 1.1, (top) => (scroller.scrollTop = top), {
        to: 230,
        ease: 'power2.inOut'
      })
      cards.forEach((card, index) => tl.from(card, { opacity: 0, y: 14, duration: 0.35 }, at(0.7 + index * 0.08)))
      cur.show(0.4, { x: 700, y: 560 })
      cur.move(1.1, { x: 520, y: 470 }, 0.5)
    }
  )

  // Search: titles and your parties in one list, with the match marked.
  shot(
    'reel-search',
    4,
    'Search titles and your parties',
    (doc) => ({ view: fitView(around([$('[role="listbox"]', doc), $('[role="combobox"]', doc)], 10), 0.96) }),
    ({ at, cur, all }) => {
      const options = all('[role="option"]')
      options.forEach((option, index) => tl.from(option, { opacity: 0, y: 8, duration: 0.25 }, at(0.25 + index * 0.05)))
      cur.show(0.5, on(options[0], 0.7, 0.5))
      ;[1, 2].forEach((row, step) => {
        const when = 0.9 + step * 0.3
        cur.move(when, on(options[row], 0.7, 0.5), 0.2)
        tl.set(options[row - 1], { backgroundColor: 'rgba(0,0,0,0)' }, at(when + 0.1))
        tl.set(options[row], { backgroundColor: N800 }, at(when + 0.1))
      })
    }
  )

  // The window leaves with the last shot.
  tl.to(['#reel-note', '.reel-label'], { opacity: 0, duration: 0.2 }, t - 0.3)
  tl.to('#win', { opacity: 0, scale: 0.95, filter: 'blur(10px)', duration: 0.35, ease: 'power2.in' }, t - 0.35)
  tl.set('#win', { visibility: 'hidden' }, t)
  tl.set('#reel', { visibility: 'hidden' }, t)
  return t
}

// ---------- 8 and 9. How it's built, and the end card ----------

const endScene = ({ tl }, at) => {
  tl.set('#hood', { autoAlpha: 1 }, at)
  const lines = $$('.hood-lines p')
  const stackItems = $$('.stack dt, .stack dd')
  gsap.set(['.hood-title', ...lines], {
    opacity: 0,
    y: 16,
    filter: 'blur(8px)'
  })
  gsap.set(stackItems, { opacity: 0, x: 14 })

  tl.to('.hood-title', { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.5 }, at)
  lines.forEach((line, index) => {
    const when = at + index * 8 * BEAT
    tl.to(line, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.6 }, when)
    if (index > 0) tl.to(lines[index - 1], { color: '#79716b', duration: 0.5 }, when)
  })
  tl.to(stackItems, { opacity: 1, x: 0, duration: 0.45, stagger: 0.07 }, at + 0.8)
  const outro = at + 16 * BEAT
  tl.to('#hood', { autoAlpha: 0, duration: 0.6, ease: 'power2.in' }, outro - 0.6)

  // The end card.
  tl.set('#outro', { autoAlpha: 1 }, outro)
  const text = ['#outro .wordmark', '.outro-line', '.outro-credit', '.outro-repo', '.outro-films']
  gsap.set(text, { opacity: 0, y: 16, filter: 'blur(8px)' })
  tl.to(text, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.7, stagger: 0.25 }, outro + BEAT)

  return outro + 13 * BEAT
}

// ---------- Player ----------

const fit = () => {
  const scale = RECORD ? 1 : Math.min(innerWidth / 1920, innerHeight / 1080)
  $('#stage').style.setProperty('--s', scale)
}

const timecode = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

const start = async () => {
  document.documentElement.classList.toggle('record', RECORD)
  fit()
  addEventListener('resize', fit)

  // render.mjs reads this when the film doesn't load, to say where it stopped.
  window.__loading = 'clip'
  clipUrl = URL.createObjectURL(await (await fetch('clips/big-buck-bunny.mp4')).blob())
  window.__loading = 'pages'
  await Promise.all([...WINDOW.map((name) => loadScreen(name, $('#cam'))), loadScreen('room-joyce', $('#cam2'))])
  window.__loading = 'preparing'
  await Promise.all(
    Object.values(screens).map(async (screen) => {
      await prepare(screen)
      window.__loading += ` ${screen.name}`
    })
  )
  window.__loading = 'fonts'
  await within(document.fonts.ready)
  await within(
    Promise.all(
      ['500', '700', '800'].map((weight) => document.fonts.load(`${weight} 16px halyard-display`).catch(() => {}))
    )
  )

  window.__loading = 'building'
  const tl = build()
  const duration = tl.duration()

  const playButton = $('#play')
  const scrubber = $('#scrub')
  const time = $('#time')
  const controls = $('#controls')

  const sync = () => {
    scrubber.value = String(Math.round((tl.time() / duration) * 1000))
    time.textContent = `${timecode(tl.time())} / ${timecode(duration)}`
    playButton.textContent =
      tl.paused() || tl.time() >= duration ? (tl.time() >= duration ? 'Replay' : 'Play') : 'Pause'
  }

  tl.eventCallback('onUpdate', () => {
    void paint(tl.time())
    sync()
  })

  // A music.mp3 beside this page plays along, to try a track against the film before rendering it in. Browsers
  // only start sound after a click or a key, so it joins at the first one.
  const music = RECORD ? null : new Audio('music.mp3')
  if (music) music.volume = 0.35
  const syncMusic = () => {
    if (!music || music.error) return
    const playing = !tl.paused() && tl.time() < duration
    if (Math.abs(music.currentTime - tl.time()) > 0.15) music.currentTime = tl.time()
    if (playing) music.play().catch(() => {})
    else music.pause()
  }
  tl.eventCallback('onComplete', syncMusic)

  const toggle = () => {
    if (tl.time() >= duration) tl.restart()
    else tl.paused(!tl.paused())
    sync()
    syncMusic()
  }

  playButton.addEventListener('click', toggle)
  scrubber.addEventListener('input', () => {
    tl.pause()
    tl.time((Number(scrubber.value) / 1000) * duration)
    sync()
    syncMusic()
  })

  addEventListener('keydown', (evt) => {
    if (evt.target === scrubber) return
    if (evt.key === ' ') {
      evt.preventDefault()
      toggle()
    }
    if (evt.key === 'ArrowRight') tl.time(Math.min(duration, tl.time() + 2))
    if (evt.key === 'ArrowLeft') tl.time(Math.max(0, tl.time() - 2))
    if (evt.key.toLowerCase() === 'r') tl.restart()
    if (evt.key.toLowerCase() === 'f') document.documentElement.requestFullscreen?.()
    syncMusic()
  })

  // The controls show while the pointer moves, then get out of the picture.
  let hide
  addEventListener('pointermove', () => {
    controls.classList.add('on')
    clearTimeout(hide)
    hide = setTimeout(() => controls.classList.remove('on'), 1800)
  })

  // For render.mjs: jump to a time and wait until it's painted, the room's picture included.
  window.__film = {
    duration,
    seek: async (seconds) => {
      tl.pause()
      tl.time(seconds)
      await paint(seconds)
      return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))
    }
  }

  tl.time(0)
  await paint(0)
  sync()
  if (!RECORD && !matchMedia('(prefers-reduced-motion: reduce)').matches) tl.play()
}

start()
