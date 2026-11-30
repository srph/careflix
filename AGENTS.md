# Care.tv

Care.tv makes it easy to watch movies and TV shows together with people you care about, no matter how far apart — synced playback, live chat, and party invitations in one shared "watch party" room.

## Tech stack

- **API** (`api/`) — PHP / Laravel, authenticated via Laravel Passport, real-time events via Pusher. See [api/AGENTS.md](api/AGENTS.md).
- **UI** (`ui/`) — React + TypeScript, bundled with Vite, routed with React Router. See [ui/AGENTS.md](ui/AGENTS.md).

The two are deployed and run independently — the UI talks to the API over HTTP/OAuth and subscribes to Pusher channels for real-time sync.

## Commands

```bash
make install   # composer + npm dependencies, copies .env.example -> .env
make start     # starts Docker MySQL, then API on :8000 and web on :8484
make start:api # API only
make start:db  # Docker MySQL 5.7 on 127.0.0.1:3307; root/root, database tv
make start:web # web only
```

## Showcase

`showcase/` is a film of the app, played from the login page ("What's Careflix? Watch the tour") and the library's nav ("Tour"), both through `ui/src/components/showcase-dialog/`.

- It isn't a redraw: `capture.mjs` photographs the real UI into `showcase/screens/`, against a mocked API and Pusher (`fixtures.mjs`). `showcase.js` moves those pages on one GSAP timeline.
- Update it only when asked; it doesn't follow UI changes.
- After a UI change it should show: start the UI on port 8486, then `node showcase/capture.mjs`.
- Check stills: `node showcase/render.mjs --stills 8,24,43`.
- Music: `showcase/music.mp3` (not committed) is "Happy Dance" by HoliznaCC0, CC0, from opengameart.org/content/happy-pop-electronic-collection, with its first second cut (`ffmpeg -ss 1 -i "06 HoliznaCC0 - Happy Dance.mp3" showcase/music.mp3`). It's 120 BPM, the film's grid, and the band comes in at 7s with the library.
- Render: `node showcase/render.mjs --volume 0.58` (needs Chrome, ffmpeg and `ui/node_modules`; the output isn't committed). That volume puts this track at -18 LUFS.
- Then refresh the login page's committed 720p copy, `ui/public/showcase.mp4`:

```bash
ffmpeg -y -i showcase/careflix-showcase.mp4 -vf scale=1280:-2 -c:v libx264 -crf 26 -preset slow -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart ui/public/showcase.mp4
```

- To watch it live, serve the repo root on `localhost` and open `/showcase/`; the font kit rejects other hosts.
- Its titles are the free ones `FreeShowSeeder` seeds; never put a title in it that isn't.
