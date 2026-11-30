/*
  The film's cast and library: what the mocked API serves while capture.mjs photographs the app.
  The titles are the ones api/database/seeds/FreeShowSeeder.php seeds (open movies and public-domain films).
*/

const PREVIEWS = '/__seed/previews/'
const AVATARS = '/__avatars/'

const person = (id, name, avatar) => ({
  id,
  name,
  email: `${name.toLowerCase()}@example.test`,
  avatar: avatar ? `${AVATARS}${avatar}` : null,
  is_online: true
})

export const kier = person(1, 'Kier', 'memoji-2.webp')
export const joyce = person(2, 'Joyce', 'memoji-1.webp')
export const mira = person(3, 'Mira', 'memoji-3.webp')
export const leo = person(4, 'Leo', null)
export const andrea = person(5, 'Andrea', null)
export const paolo = person(6, 'Paolo', null)

const movie = (id, slug, title, year, duration, synopsis, language = 'English') => ({
  id,
  slug,
  title,
  title_type: 'movie',
  preview_image: `${PREVIEWS}${slug}.jpg`,
  synopsis,
  air_start: `${year}-01-01 00:00:00`,
  air_end: null,
  language,
  age_rating: '',
  movie: {
    id: 1000 + id,
    show_id: id,
    title: null,
    duration,
    video_url: `/__clips/${slug}.mp4`,
    subtitle_url: null
  }
})

const series = (id, slug, title, from, to, synopsis, episodes) => ({
  id,
  slug,
  title,
  title_type: 'series',
  preview_image: `${PREVIEWS}${slug}.jpg`,
  synopsis,
  air_start: `${from}-01-01 00:00:00`,
  air_end: `${to}-01-01 00:00:00`,
  language: 'English',
  age_rating: '',
  groups_count: 1,
  movie: null,
  episodes: episodes.map(([name, duration, about], index) => ({
    id: 2000 + id * 20 + index,
    show_id: id,
    title: name,
    synopsis: about,
    duration,
    preview_image: `${PREVIEWS}${slug}-${index + 1}.jpg`,
    video_url: `/__clips/${slug}-${index + 1}.mp4`,
    subtitle_url: null
  }))
})

export const shows = [
  movie(
    1,
    'big-buck-bunny',
    'Big Buck Bunny',
    2008,
    596,
    'A gentle giant of a rabbit finally has enough of three bullying rodents, and plans a gloriously over-engineered revenge.'
  ),
  movie(
    2,
    'sintel',
    'Sintel',
    2010,
    888,
    'A lone traveller crosses frozen mountains and deserts in search of Scales, the baby dragon she once nursed back to health.'
  ),
  series(
    3,
    'caminandes',
    'Caminandes',
    2013,
    2016,
    'Koro the llama takes on fences, berries and penguins in the wilds of Patagonia.',
    [
      ['Llama Drama', 90, 'Koro has trouble crossing an apparently empty road.'],
      ['Gran Dillama', 146, 'Koro hunts for food on the other side of a fence, and the fence has opinions.'],
      ['Llamigos', 150, 'Koro meets Oti, a pesky penguin, in a battle over the last tasty berries of winter.']
    ]
  ),
  movie(
    4,
    'night-of-the-living-dead',
    'Night of the Living Dead',
    1968,
    5753,
    'Seven strangers barricade themselves in a Pennsylvania farmhouse as the recently dead rise and close in.'
  ),
  movie(
    5,
    'his-girl-friday',
    'His Girl Friday',
    1940,
    5505,
    'A newspaper editor uses every trick he knows to keep his star reporter, and ex-wife, from remarrying.'
  ),
  movie(
    6,
    'tears-of-steel',
    'Tears of Steel',
    2012,
    734,
    'In an Amsterdam overrun by robots, soldiers and scientists restage one moment from the past to save what is left.'
  ),
  series(
    7,
    'superman',
    'Superman',
    1941,
    1942,
    'The Fleischer Studios cartoons that taught Superman to fly: mad scientists, mechanical monsters and runaway trains.',
    [
      ['The Mad Scientist', 621, 'A scientist threatens Metropolis with his Electrothanasia-Ray.'],
      ['The Mechanical Monsters', 611, 'An inventor sends an army of flying robots to rob the city.'],
      ['Billion Dollar Limited', 505, 'Masked robbers go after a train carrying a billion dollars in gold.'],
      ['The Arctic Giant', 508, 'A frozen tyrannosaur thaws out in the Metropolis museum.'],
      ['The Bulleteers', 475, 'A gang with a rocket car holds the city to ransom.'],
      ['The Magnetic Telescope', 460, 'An astronomer pulls a comet towards the Earth, and loses control of it.'],
      ['Electric Earthquake', 523, 'A scientist threatens to shake Manhattan into the sea.'],
      ['Volcano', 466, 'Lois and Clark cover a volcano that is about to wake up.']
    ]
  ),
  movie(
    8,
    'the-general',
    'The General',
    1926,
    4714,
    'When Union spies steal his beloved locomotive, a Southern engineer chases them down the line single-handed.',
    'Silent'
  ),
  movie(
    9,
    'cosmos-laundromat',
    'Cosmos Laundromat',
    2015,
    731,
    'On a desolate island, a suicidal sheep named Franck meets a salesman who offers him the gift of a lifetime. Any lifetime.'
  ),
  movie(
    10,
    'sherlock-jr',
    'Sherlock Jr.',
    1924,
    2648,
    'A film projectionist who longs to be a detective falls asleep and walks straight into the movie he is showing.',
    'Silent'
  ),
  movie(
    11,
    'sprite-fright',
    'Sprite Fright',
    2021,
    630,
    'Rowdy teenagers trek into an isolated forest and meet peaceful mushroom creatures, who turn out to be a force of nature.'
  ),
  movie(
    12,
    'a-trip-to-the-moon',
    'A Trip to the Moon',
    1902,
    772,
    'A band of astronomers fire themselves at the Moon in a cannon-propelled capsule, and meet the locals.',
    'Silent'
  ),
  movie(
    13,
    'house-on-haunted-hill',
    'House on Haunted Hill',
    1959,
    4483,
    'An eccentric millionaire offers five strangers $10,000 each to spend one night in a house with a murderous past.'
  ),
  movie(
    14,
    'elephants-dream',
    'Elephants Dream',
    2006,
    654,
    'Two men wander a vast, shifting machine. One of them is sure he understands it.'
  ),
  movie(
    15,
    'nosferatu',
    'Nosferatu',
    1922,
    5602,
    'A young estate agent travels to Transylvania to close a deal with Count Orlok, who takes an interest in his wife.',
    'Silent'
  ),
  movie(
    16,
    'carnival-of-souls',
    'Carnival of Souls',
    1962,
    4980,
    'After surviving a car wreck, a church organist is drawn to an abandoned lakeside carnival and the pale figure who follows her.'
  ),
  movie(
    17,
    'the-little-shop-of-horrors',
    'The Little Shop of Horrors',
    1960,
    4288,
    'A clumsy florist’s assistant grows a plant that makes the shop famous. It only asks for one thing in return.'
  ),
  movie(
    18,
    'steamboat-willie',
    'Steamboat Willie',
    1928,
    461,
    'A mischievous deckhand whistles his way down the river and turns the cargo into an orchestra.'
  ),
  movie(
    19,
    'plan-9-from-outer-space',
    'Plan 9 from Outer Space',
    1959,
    4700,
    'Aliens raise the dead to stop humanity building a doomsday weapon. Often called the worst film ever made.'
  )
]

export const show = (slug) => shows.find((item) => item.slug === slug)

const member = (user, active = true) => ({
  ...user,
  pivot: { is_active: active }
})

/** A party as the API serialises it. */
export const party = (id, code, slug, members, { time = 0, playing = false, episode = null, active = [] } = {}) => {
  const of = show(slug)
  const source = episode === null ? of.movie : of.episodes[episode]
  return {
    id,
    join_code: code,
    creator: members[0],
    video: {
      ...source,
      title: source.title ?? of.title,
      preview_image: source.preview_image ?? of.preview_image,
      show: of,
      group: episode === null ? null : { id: 300 + of.id, title: 'Season 1' }
    },
    members: members.map((user) => member(user, active.length ? active.includes(user) : true)),
    is_playing: playing,
    current_time: time,
    last_activity_at: '2026-11-27T21:10:00+08:00',
    invitations: []
  }
}

// The room the film lives in: Kier starts it alone, Joyce joins with its code, and Mira is invited. The clip in
// clips/ starts at 1:40.
export const CLIP_STARTS = 100
export const roomAlone = party(41, '482913', 'big-buck-bunny', [kier], {
  time: CLIP_STARTS
})
// What Joyce sees of it when she types the code: Kier, a few seconds in.
export const roomPreview = party(41, '482913', 'big-buck-bunny', [kier], {
  time: CLIP_STARTS + 7,
  playing: true
})
// The room once Joyce is in: where Kier invites Mira from, and (a little further on) what her invitation shows.
export const roomTwo = party(41, '482913', 'big-buck-bunny', [kier, joyce], {
  time: CLIP_STARTS
})
export const roomInvited = { ...roomTwo, current_time: CLIP_STARTS + 12, is_playing: true }
// What accepting it returns: Mira is a member, and not in the room until her page gets there.
export const roomAccepted = party(41, '482913', 'big-buck-bunny', [kier, joyce, mira], {
  time: CLIP_STARTS + 12,
  playing: true,
  active: [kier, joyce]
})
export const room = party(41, '482913', 'big-buck-bunny', [kier, joyce, mira], {
  time: CLIP_STARTS
})

// The rooms on the home page.
export const myParties = [
  party(42, '730164', 'sintel', [kier, joyce], {
    time: 412,
    playing: true,
    active: [joyce]
  }),
  party(43, '118540', 'caminandes', [kier, mira, leo], {
    time: 61,
    episode: 1,
    active: [mira, leo]
  }),
  party(44, '905327', 'night-of-the-living-dead', [kier, joyce, mira, leo], {
    time: 2710
  })
]

let logId = 0
const at = (clock) => `2026-11-27 ${clock}`
export const activity = (user, kind, clock, meta = null) => {
  const id = ++logId
  return {
    id,
    party_id: room.id,
    type: 'activity',
    created_at: at(clock),
    activity: {
      id,
      text: kind,
      kind,
      meta,
      user,
      created_at: at(clock),
      updated_at: at(clock)
    }
  }
}
export const message = (user, text, clock) => {
  const id = ++logId
  return {
    id,
    party_id: room.id,
    type: 'message',
    created_at: at(clock),
    message: { id, text, user, created_at: at(clock), updated_at: at(clock) }
  }
}

/** The room's whole conversation. The film shows it a message at a time. */
export const roomLogs = () => [
  activity(kier, 'created', '21:02:00'),
  activity(kier, 'played', '21:02:05', { seconds: CLIP_STARTS }),
  activity(joyce, 'joined_code', '21:03:00'),
  activity(mira, 'accepted', '21:03:20'),
  message(joyce, 'ok snacks acquired 🍿', '21:03:30'),
  message(mira, 'wait is that a butterfly', '21:03:40'),
  message(kier, 'nobody touch the butterfly', '21:03:50'),
  message(joyce, 'he is SO gentle', '21:04:00'),
  message(joyce, 'i would die for this rabbit', '21:04:05'),
  message(mira, 'uh oh', '21:04:15'),
  message(kier, 'those three are up to something', '21:04:20')
]

export const invitation = (id, of, sender, recipient = kier, action = 'pending') => ({
  id,
  party_id: of.id,
  invitation_code: `INVITE-${id}`,
  party: of,
  sender,
  recipient,
  action,
  expires_at: '2099-01-01T00:00:00Z',
  created_at: at('21:00:00'),
  updated_at: at('21:00:00')
})
