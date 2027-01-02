# ProfStudio — Profcon's photo studio

Put all event photos in a Google Drive folder. The **public link** is a face scan: an attendee takes a selfie and gets only the photos they are in. The **team** logs in with a username + password to see every photo, **click any photo** to get every other photo of each person in it, and browse People.

- Photos are shown straight from Google Drive — nothing is copied or stored, on the Mac or on Vercel.
- The selfie never leaves the phone: the face is found and turned into a face code in the browser (ONNX Runtime Web); only that code is sent to search.
- Downloads, zips, frames, cards and reels are all made in the browser.
- New photos added to Drive go live on the website by themselves every hour (GitHub Actions).

## Home page

`/` (`web/index.html`, `home.css`, `home.js`) is the playful front door: a quilt built from the logo, with a DP maker in the ring and every feature as a tile. The picked photo is handed to the asset library (Cache storage `ps-hand`, on the device only), so it is already in the other DP styles and reel frames. Below it: reel frames, the road past the campus visits (`<li>` items in `#stops`), and the theme. The studio is at `/studio.html`; old `/#/…` links still open it. `studio.html#/assets/<design id>` opens one design. Reel previews in `web/img/home/` are pictures of the designs: make them again if a design changes.

`/sticker.html` (`sticker.js`) makes square stickers with a face and a name: five designs, as a picture or a 6 second video.

`caption.js` has the words shared with a DP, wallpaper or poster; their short links (`/#dp-ring`, `/#wallpaper-dates`) open that design. `welcome.js` is the window that greets visitors on the home page, once per visit.

`/design.html` (`design.css`, `design.js`) is the page for designers: logos, blank posters, dates and QR, colours, patterns, see-through frames and the words, one by one or as one ZIP. `node scripts/render-kit.mjs` makes all the files in `web/kit/` (run it again when a reel frame, the QR code or the logo changes). All Round Gothic is linked, not shared: its licence does not allow it. Dhikk is only in the locked team ZIP (the team says Font Kallos gave permission), never in the open kit. The PIN box opens `web/team-fonts.locked`, an encrypted ZIP of the fonts in `fonts-team/` (not in git): add font files there, run `node scripts/lock-fonts.mjs`, and the PIN is in `.env` as `FONT_PIN`.

`/group.html` (`group.js`) makes a DP for a group: type the name, pick a colour, download. The big letters come from the name and can be changed. `node scripts/render-groups.mjs` makes its example pictures (`web/img/groups/`) and link preview.

`/course.html` (`course.js`) says "I'm going to Profcon" the way a course would: a prescription, a blueprint, a court order and six more, with your name on it, as a post or a story. `#law-from-medicine` is the challenge link (no name in it). After changing a card run `node scripts/render-courses.mjs`: it makes the home page pictures and `img/course-share.jpg`.

Every page shares the look of the home page. The studio's version is the last block of `app.css`: visitors get the home header, a yellow band with a quilt picture (`img/home/quilt-*.svg`) and the green footer (install and team login are there); the team gets a solid bar with its tabs.

The Stories section on the home page has five Instagram stories (`web/img/stories`, a full size .jpg and a small .webp each); "Put yourself in Profcon" takes the visitor's photo. Six more are animated, drawn live by `web/story.js`; the .mp4 files are the same 15 seconds, fetched only to save or share.

Today's DP on the home page (`web/today.js`) is a different ready-made picture for every day of the countdown, each event day and afterwards; it changes at midnight India time. On your own computer, `/?day=5` shows the picture for five days to go (0 to -2 are the event days, -3 is after). The Invite a friend buttons open WhatsApp with the message in `invite()`.

`web/nav.js` is the bar at the bottom of phones, shared by both pages; the ring in the middle opens Create.

## Features

### For attendees (public link)

| Feature | How it works |
|---|---|
| **Find me** | Selfie or upload → every photo you're in. Strict / Balanced / Loose sets how sure a match must be. |
| **Me + my friends** | "+ Add a friend" (another selfie or photo), or one tap on a group selfie → only the photos with all of you together. |
| **Download with frame** | Download one photo, Select, or Download all (zip). Tick **Add frame** to put a slim event strip (logo, event name, site, photographer credit) under each photo. Off by default, since Drive photos may already be framed. |
| **Make my card** | A 4:5 "I was at …" card built around your face in your best photo. Share it straight to Instagram/WhatsApp from the phone, or save it. |
| **Share link** | A private link to "my photos" (signed, so nobody can change it to see other photos). The phone also remembers it: **Open my saved photos**. |
| **Notify me** | Leave a WhatsApp number or email (with consent). When new photos with you arrive, the team sees it on the Dashboard and sends you your link in one tap. |
| **Hide me** | Keeps your face out of Find me for everyone, including you. |
| **മലയാളം / English** | Every public screen in both languages (follows the phone's language, switch at the top). |
| **Install as an app** | Add to home screen; opens instantly and keeps the face scanner's models offline. |
| **Profile picture & Status** | The card maker also makes a round profile picture with the event ring ("I was at Profcon", safe for WhatsApp's circle crop) and a 9:16 Status/Story — from their photos or their own selfie. |
| **Asset library** | 11 posters (4:5), 12 ready-made WhatsApp DPs (no photo needed; two are painted pictures in `web/img/dps`), 5 profile pictures and 10 reel frames in the 30th Profcon poster style (`web/assets.js`), 6 phone wallpapers (`web/img/wallpapers`), and 5 moving reel frames (`web/outro.js`): the frame loops around the video, the last loop ends with the video, and a matching 3 second outro follows. The outros can also be saved alone (after changing one, run `node scripts/render-outros.mjs` to renew the MP4s in `web/img/outros`). An outro can also be put after a clip with "Ending" in the maker. Add a photo or video, move and zoom it, type a speaker or session name, then save a picture or an MP4 with sound (up to 90 s), or download the transparent PNG frame for CapCut, InShot or VN. The Countdown frame counts the days by itself. Event dates and place are at the top of the file. |
| **Programme** | Locked: the page shows only a PIN box. With the PIN: a search, every session in tabs (Day 1 to 3, Venue 2), and Names (everyone with their sessions); each line copied with one tap, or a whole session or day, with **Now** and **Next** during the event. **Chart** shows the whole event at a glance; a tick marks a session as done. Ticks are kept in the browser, and shared between everyone with the PIN once Upstash storage is connected (`api/ticks`; the key is `PROGRAMME_KEY` in `.env`, made by the lock script). **Log out** locks the page again. The words are in `programme-team/programme.txt` (not in git: this repo is public) and the PIN is `PROGRAMME_PIN` in `.env`. After a change run `node scripts/lock-programme.mjs` and push `web/programme.locked`. A 4 number PIN stops visitors, not someone who tries every number. |
| **Highlights** | A small public album the media team picks (☆ Highlight in the photo viewer, up to 120). Never the whole gallery. |
| **Feedback** | Star rating and a note on the Programme page; results on the Dashboard. Needs the Upstash storage. |
| **Privacy page** | "How your photo is used" explains all of the above in plain words. |

### For the media team (team login)

| Feature | How it works |
|---|---|
| **Click a photo → matching photos** | Every face gets a chip with "in N photos". Click a face to see all their photos; **Together** shows photos with all of them. |
| **Search by words** | Type *stage, award, audience, panel, prayer, food, group photo…* or tap a word chip. Each photo is tagged with CLIP when it is analysed. Also searches folder, file name and photographer. |
| **Best shots** | Groups near-copies (bursts, the same pose twice) and keeps the sharpest; ★ marks the best of each set. Clearly blurry faces are flagged. |
| **Timeline** | Photos grouped by day (or by session — see Schedule) in shooting order. |
| **People** | Everyone found in 2+ photos. Name a person on the studio computer and the name sticks. Search by name. |
| **Speaker pages** | On a person: **Share page** gives a public link to all their photos. For a named person the page keeps up with new photos. |
| **Make reel** | A ~15 s vertical video (1080×1920, MP4 in Safari/Chrome) of a person's best photos with the event's title and end cards. |
| **Hide from public** | On a person: keep them out of public search (for children, or anyone who asks). |
| **Dashboard** | Scans per day, how many found their photos, downloads, cards, shares, most downloaded photos, most wanted people, the Notify-me list (with "Send on WhatsApp"), and the hidden list (with Undo). |
| **Studio** (studio computer) | Drive folders, sync, event name, event page (about + links), site address, photographer credit per folder, schedule, "keep children out of public search", and **Publish now**. |

Children: faces the age model reads as under 13 are left out of public search. It reads 10–13 year olds as older, so for those use **Hide from public** on the person.

### Live sessions (online, before the event)

Team → **Live** → *New live session* gives two links:

- **Join link** for everyone (share on WhatsApp). One tap opens the session in the browser, with no app or account. Viewers are **hidden**: nobody, not even other viewers, sees who is watching. Everyone sees **👁 how many are watching**. A viewer only shows a nickname (or "Guest 1234") when they chat or ask.
- **Host link** for guest speakers (the team can host after logging in). Hosts turn on camera, mic and **screen share**, see **raised hands** and **bring a viewer on stage** to speak, **pin questions**, delete chat messages or turn off someone's chat, and **end the session for everyone**.
- **Attendance** (on by default when making a session): viewers type their **name and phone number** to join. Only hosts see them, in the 📋 tab of the live screen, with **Download (Excel)**. With the Upstash storage connected, the list is also kept after the class (Live page → *Download attendance*), one row per phone with first/last join and how many times they joined. Other viewers still can't see who is watching.
- Everyone gets realtime **chat**, **Questions** with upvotes, floating **reactions** (❤️ 👏 🔥 😂 🙏), and Malayalam/English. Latecomers receive the chat so far.

Video runs on **LiveKit** (WebRTC, low delay, adapts to slow phones). Create a project at [livekit.io](https://livekit.io) → Settings → Keys, and add `LIVEKIT_URL` (`wss://…livekit.cloud`), `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` in Vercel. The free plan covers about 5,000 viewer-minutes a month (for example 80 people for an hour) and up to 100 people at once; the $50/month plan covers 150,000 minutes. LiveKit is open source, so it can also run on your own server later.

To try it on this computer: `brew install livekit`, run `livekit-server --dev`, then `node scripts/dev-site.js --livekit-dev` and open http://localhost:8790.

## Setup (once)

```bash
./setup.sh
```

This makes the Python environment and downloads the models into `models/`: face finder + face codes + age (`buffalo_l`), the small face model phones load (`buffalo_s`), and CLIP for word search (`clip`).

## Run

```bash
./run.sh
```

Open http://localhost:8765/studio.html → **Studio** → paste the Drive folder link → **Add**. Subfolders (Day 1, Day 2, …) become filter chips.

**The Drive folder must be shared as "Anyone with the link → Viewer".** No Google login is needed. For very large folders a free Google API key (Drive API) makes listing faster — put `GOOGLE_API_KEY=…` in `.env` (and as a GitHub Actions secret for the hourly update).

## The website (Vercel, from GitHub)

The Vercel project is connected to this GitHub repo; every push redeploys.

**Vercel → Project → Settings → Environment Variables**

| Variable | |
|---|---|
| `PROFSTUDIO_PASS` | Team password. Until it is set only the public scan works (and share links are off). |
| `PROFSTUDIO_USER` | Team username (default `profcon`). |
| `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | Optional: turns on Live sessions (see above). |
| `PROFSTUDIO_SECRET` | Optional: any long random text; signs logins and share links. Changing it logs everyone out and breaks old links. |

**Vercel → Project → Storage → Create → Upstash Redis** (free tier) and connect it to the project, then redeploy. This turns on **Notify me**, **Hide me**, **Hide from public** and the **Dashboard**, and makes scan limits per phone exact. It sets `KV_REST_API_URL` / `KV_REST_API_TOKEN` by itself.

### Keeping it up to date

- **By itself:** `.github/workflows/update-photos.yml` checks the Drive folders every hour (about 30 s when nothing is new). When photos are added, changed or removed it analyses only those on GitHub's computers, updates `site-data/` and pushes; Vercel redeploys. Run it any time from GitHub → Actions → *Update photos from Drive* → Run workflow.
- **From the studio Mac:** Studio → **Publish now**, or `./publish.sh`. Use this after naming people or changing credits, schedule or settings.

`site-data/` holds the photo list and face codes (no photos, no passwords). It is bundled only with the API function and is never served as a public file. It also holds everything the hourly update needs to carry on from where the Mac left off.

## How it works

- `profstudio/faces.py` — SCRFD face detector (two passes, so both crowd faces and close-ups are found), ArcFace face codes, age estimate; ONNX Runtime (CoreML on Apple Silicon).
- `profstudio/tags.py` — word tags with CLIP (`python -m profstudio.tags build` rebuilds the word codes after editing the list).
- `profstudio/quality.py` — sharpness and near-copy detection for Best shots.
- `profstudio/sources.py` — local folders and public Google Drive folders. Camera times are read from the first 128 KB of each original.
- `profstudio/indexer.py` — background sync: finds new / changed / deleted photos and analyses each in memory.
- `profstudio/search.py` — matching (cosine similarity with query expansion) and grouping faces into people.
- `profstudio/server.py` — studio server; `auth.py` — team login and signed share links; `settings.py` — credits, schedule; `export.py` — the website's index; `update.py` + `drivecheck.py` — the hourly update.
- `api/index.js` — the website's API (one Vercel function): scan, share links, team pages, Notify me, Hide me, stats, rate limits.
- `web/` — the app (plain HTML/CSS/JS): `scan.js` on-device face scan, `media.js` frames / cards / reels, `i18n.js` English + Malayalam, `zip.js` in-browser zip, `sw.js` offline app.

## Privacy

Selfies never leave the phone. Nothing about a visitor is stored unless they choose **Notify me** (face code + contact, kept up to 90 days; remove from the Dashboard) or **Hide me** (face code only). Public visitors can only get back photos that match their own face, or a set someone shared with them by a signed link.

## Licence note

The face models are InsightFace's `buffalo_l` and `buffalo_s` packs, released for **non-commercial research use**. That fits a non-profit student conference's own photo studio; if ProfStudio is ever sold or used commercially, swap in a commercially licensed model. CLIP (OpenAI, via Xenova's ONNX export) is MIT-licensed.

`web/events.js` is the one list of dates (online meets, Pre Profcon stops). The home page road and the Programme page both read it: add a date there and it appears in both, then fades once it is over.
