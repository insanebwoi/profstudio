# ProfStudio — Profcon's photo studio

Put all event photos in a Google Drive folder. The **public link** is just a face scan: an attendee takes a selfie and gets only the photos they are in. The **team** logs in with a username + password to see every photo, **click any photo** to get every other photo of each person in it, and browse People.

- Photos are shown straight from Google Drive — nothing is copied or stored, on the Mac or on Vercel.
- The selfie never leaves the phone: the face is found and turned into a face code in the browser (ONNX Runtime Web); only that code is sent to search.
- "Download all" builds the zip in the browser from Drive originals.

## What it does

| Feature | How it works |
|---|---|
| **Click a photo → matching photos** | Every face in the photo is detected; each face gets a chip with "in N photos". Click a face (or its box on the photo) to see all their photos. **Together** shows photos with all of them in one frame. |
| **Find me** | Selfie or upload → every photo you're in. The selfie is not saved. |
| **People** | Everyone found in 2+ photos, grouped automatically, most-photographed first. Name a person (e.g. a speaker) on the studio computer and the name sticks across re-syncs. |
| **Strict / Balanced / Loose** | How sure a match must be. Balanced is the default; Loose also shows possible matches. |
| **Live event mode** | Studio → "Check for new photos every 2 min": photographers keep uploading to Drive, new photos show up on their own. |
| **Phones on the venue Wi-Fi** | The QR code (top-right button, or Studio) opens ProfStudio on any phone on the same network. Phones get the face scan; the team logs in for everything else. Only the studio computer can change folders or names. |
| **Download** | Single photo, "Download all", or Select → Download as a zip of the original files (built in the browser). |

## Setup (once)

```bash
./setup.sh
```

This makes the Python environment and downloads the face models (`models/buffalo_l` ~190 MB for the studio, `models/buffalo_s` ~16 MB that phones load).

## Run

```bash
./run.sh
```

Then open http://localhost:8765 → **Studio** → paste the Drive folder link → **Add**. Subfolders (Day 1, Day 2, Stage, …) become filter chips on the Photos page.

**The Drive folder must be shared as "Anyone with the link → Viewer".** No Google login or API key is needed.
For very large folders (thousands of photos), a free Google API key with the Drive API enabled makes listing faster and more reliable — put it in a `.env` file next to `run.sh`:

```
GOOGLE_API_KEY=your-key
```

A folder on this computer (for example a photographer's card dump) also works: paste its path instead of a link.

## Team login

The website's team login comes from Vercel → Project → Settings → Environment Variables:
`PROFSTUDIO_USER` (default `profcon`), `PROFSTUDIO_PASS`, and optionally `PROFSTUDIO_SECRET` (any long random text; changing it logs everyone out). Until `PROFSTUDIO_PASS` is set, only the public face scan works.
The studio Mac uses its own `.env` (created on first start) for phones on the venue Wi-Fi; the Mac itself is always logged in.

## Publish the website (Vercel, from GitHub)

The Vercel project is connected to this GitHub repo; every push redeploys. After new photos are analysed:

```bash
./publish.sh
```

It exports the face index into `site-data/` (photo list + face codes, no photos, no passwords), commits and pushes. `site-data/` is bundled only with the API function and is never served as a public file.

## Speed

On an M1 MacBook, about 0.6 s per photo (download + detect + recognise). 1,000 photos ≈ 10 minutes, once; after that only new photos are analysed. Photos become searchable while the rest are still being processed.

## How it works

- `profstudio/faces.py` — SCRFD face detector (two passes, so both crowd faces and close-up selfies are found) + ArcFace recognition, on ONNX Runtime (CoreML on Apple Silicon).
- `profstudio/sources.py` — local folders and public Google Drive folders (Drive API with a key, or Drive's public folder page without one). Photos are fetched at 2048 px for analysis; originals are fetched only for downloads.
- `profstudio/indexer.py` — background sync: finds new / changed / deleted photos, analyses each in memory, stores two face codes per face (accurate ArcFace r50 + the small MobileFaceNet that phones run).
- `profstudio/search.py` — matching (cosine similarity with query expansion, so the same person is found at harder angles and in bad light) and grouping faces into people.
- `profstudio/server.py` — studio server (FastAPI); `profstudio/auth.py` — team login; `profstudio/export.py` — index export for the website.
- `web/` — the app (plain HTML/CSS/JS, Profcon colours, Cooper Hewitt); `web/scan.js` — on-device face scan; `web/zip.js` — in-browser zip.
- `cloud/` — the Vercel API (one Node function) + config; `deploy.sh` assembles and deploys it.
- The database and face codes live in `data/` (Drive photos are not stored). Delete that folder to start over.

## Privacy

Selfies never leave the phone. The face index (codes, not photos) lives in `data/` on the studio Mac and inside the website's API function; public visitors can only get back photos that match their own face.

## Licence note

The face models are InsightFace's `buffalo_l` and `buffalo_s` packs, released for **non-commercial research use**. That fits a non-profit student conference's own photo studio; if ProfStudio is ever sold or used commercially, swap in a commercially licensed model.
