# Second Brain

A personal "second brain" app: paste in notes, and it builds a semantic search
index over them, groups them into topics automatically, and lets you see how
your notes connect on a graph — even when they don't share any of the same
words.

Stack: **FastAPI** backend, **sentence-transformers** for embeddings (fully
local, no external API calls), **SQLite** for storage, **scikit-learn** for
clustering, **React + Vite** frontend with a force-directed graph view.

---

## How it works, end to end

1. You paste a note in. The backend computes a 384-dimension embedding vector
   for it locally (no network call) and stores the note's text and embedding
   in a SQLite file.
2. When you search, your query gets embedded the same way, and every stored
   note is ranked by cosine similarity to it — so a search for "outdoor
   trails" can surface a note about "hiking in the mountains" even though the
   two share no words.
3. When you (or the frontend, automatically) ask for the graph, the backend
   clusters all notes into topics (KMeans, picking the number of topics
   itself) and connects each note to its most-similar neighbors, so the
   frontend can draw it as a force-directed graph, colored by topic.

---

## Architecture

```
second-brain/
├── app/                    FastAPI backend
│   ├── main.py             App setup, CORS
│   ├── auth.py              Optional HTTP Basic Auth dependency
│   ├── routes.py           All endpoints
│   ├── db.py                SQLite access (schema, CRUD)
│   ├── embeddings.py        Loads the embedding model, embeds text
│   ├── clustering.py        KMeans + auto-k selection
│   ├── graph.py              Builds similarity edges for the graph view
│   ├── schemas.py           Pydantic request/response models
│   └── config.py            Paths, env-var driven settings
├── frontend/                React + Vite + TypeScript
│   └── src/
│       ├── api.ts            Fetch client for the backend
│       ├── auth.ts           Stores/attaches Basic Auth credentials
│       ├── App.tsx           Top-level layout and state
│       ├── truncate.ts       Shared "long note → short snippet" helper
│       └── components/
│           ├── NoteForm.tsx        Paste a note in
│           ├── SearchPanel.tsx     Semantic search box + ranked results
│           ├── GraphView.tsx       Force-directed graph (react-force-graph-2d)
│           ├── NoteDetailModal.tsx Full note text on click, from any of the three views
│           └── LoginGate.tsx       Wraps the app; shows a login form only if the backend requires one
├── scripts/
│   ├── load_notes.py         CLI to bulk-ingest a folder of .txt files
│   ├── backup_notes.py       Exports all notes from a running instance to JSON
│   └── restore_notes.py      Re-ingests notes from a backup_notes.py export
├── tests/                   pytest suite for the backend
├── render.yaml              Render Blueprint (backend deploy config)
├── .github/workflows/
│   └── deploy-pages.yml     Builds the frontend and publishes it to GitHub Pages
└── data/
    └── second_brain.db      SQLite file (created on first run, gitignored)
```

Each note ingest is the only "write" path: embed the text, store `(text,
embedding, created_at)` as one row. Search, clustering, and the graph are all
read-time computations over the full set of stored embeddings — nothing is
pre-indexed or incrementally maintained, which is deliberate (see below).

---

## Key decisions, and why

### Embeddings: `sentence-transformers` / all-MiniLM-L6-v2, run locally

- **Why this model:** it's small (~80MB), fast on CPU, and produces
  well-regarded general-purpose 384-dim sentence embeddings — good enough for
  personal notes without needing a GPU or an API key. This was specified
  up front rather than decided here.
- **Why fully local:** no note text ever leaves the machine to compute an
  embedding. The model is downloaded once from Hugging Face on first use and
  cached; after that, `get_model()` in `app/embeddings.py` prefers
  `local_files_only=True` and only falls back to a network load if the cache
  is missing. This means the app keeps working offline once warmed up, and
  isn't flaky against Hugging Face's servers on every request.
- **Why normalized embeddings:** `embed_texts()` L2-normalizes every vector.
  For normalized vectors, cosine similarity is just a dot product
  (`matrix @ query`), which is cheaper than computing norms on every search
  and lets the same trick be reused for the graph's similarity edges.
- **Why a lock around model loading:** the model is loaded lazily on first
  use via `lru_cache`, but FastAPI can run several requests' *first* calls
  concurrently (e.g. the frontend fires `/notes` and `/graph` in parallel on
  page load) before anything is cached — without a lock, that meant loading
  the ~90MB model redundantly on multiple threads at once. A `threading.Lock`
  makes the first load exclusive.

### Storage: SQLite, embeddings as BLOBs, no vector database

- **Why SQLite over a dedicated vector DB:** this is a single-user, local,
  personal app — hundreds to low thousands of notes, not millions. At that
  scale, loading every embedding into memory and computing similarity with
  NumPy is fast (single-digit milliseconds) and avoids running/operating a
  separate service. A vector database (pgvector, Chroma, FAISS index, etc.)
  would be the right call if this needed to scale to a shared/multi-user
  deployment or a much larger corpus — it isn't, so it wasn't added.
- **Why BLOBs:** each embedding is stored as raw `float32` bytes
  (`embedding.tobytes()` / `np.frombuffer(...)`) in a `BLOB` column rather
  than, say, JSON-encoded floats. It's compact and round-trips exactly.
- **Trade-off this implies:** search, clustering, and the graph all
  recompute from scratch on every request (fetch all notes, rebuild the
  embedding matrix, rerun KMeans). This is simple and correct, but doesn't
  scale indefinitely — see [Known limitations](#known-limitations).

### Clustering: KMeans with auto-k selection via silhouette score

This was an explicit choice between two reasonable options:

- **KMeans + auto-k (what's implemented):** sweep `k` from 2 up to
  `min(10, n_notes - 1)`, run KMeans at each `k`, and keep whichever `k` has
  the best [silhouette score](https://en.wikipedia.org/wiki/Silhouette_(clustering))
  — a measure of how well-separated the resulting clusters are. This gives
  clean, evenly-sized topics and never leaves a note unclustered.
- **The alternative considered: HDBSCAN/DBSCAN (density-based).** These pick
  the number of clusters automatically from data density and can label
  sparse or unusual notes as "noise" instead of forcing them into a topic.
  This is arguably a better fit for messy real journal data, but it needs an
  `eps`/density parameter that's harder to get right without tuning, and
  "noise" notes would need separate UI treatment.

KMeans + silhouette was picked for predictability and simplicity — every
note always lands in a topic, and there's no density parameter to tune per
dataset. `MIN_NOTES_TO_CLUSTER = 3` in `app/clustering.py` reflects a real
constraint, not a stylistic choice: silhouette score is only defined for
`2 ≤ k ≤ n_samples - 1`, so clustering needs at least 3 notes to mean
anything.

`/cluster` and `/graph` share the same clustering computation
(`_compute_and_persist_clusters` in `routes.py`) so a note's topic is
identical whichever endpoint you hit, and cluster assignments are persisted
back to the `notes` table each time either endpoint runs.

**Known rough edge:** KMeans' cluster *numbers* (and therefore graph colors)
aren't stable across separate runs — adding one new note reruns clustering
on the whole set, and "Topic 0" after that rerun isn't guaranteed to be the
same group of notes as "Topic 0" before it, even if the actual grouping
barely changed. This is a real limitation of the current approach, not a bug
to be quietly fixed; a proper fix (e.g. matching new cluster centroids to
the previous run's via the Hungarian algorithm) was left out as
out-of-scope for a personal app at this stage.

### The graph: top-k similarity edges, not all-pairs

`app/graph.py` connects each note to its top-5 most-similar *other* notes
(cosine similarity ≥ 0.25), de-duplicating the two directions of each pair.
An all-pairs graph (connect everything above a threshold) was the simpler
alternative, but it produces an unreadable, ever-denser "hairball" as the
number of notes grows — an O(n²) edge count. Top-k keeps the graph sparse
and roughly constant-density per note regardless of how many notes you have.

### Making the graph readable, not just accurate

A correct graph that's unreadable isn't very useful, so a few things were
added specifically for comprehension rather than correctness:

- **Hover highlighting.** Hovering a note highlights its direct connections
  and dims everything else, so you can trace one note's relationships
  without every edge in the graph competing for attention at once.
- **Auto-fit zoom.** The graph zooms to fit shortly after loading instead of
  rendering small and off-center. This caught a real bug during testing:
  `react-force-graph`'s default settle time (`cooldownTime`) is 15 seconds,
  so the fit-to-view logic (tied to the simulation reporting itself
  "stopped") wasn't firing until 15 seconds after every load. It's now set
  to 2 seconds, which also means the physics simulation stops burning CPU
  long after the layout has visually finished moving.
- **Click any note, anywhere, for the full text.** Search results, the
  notes list, and graph nodes all open the same detail view on click —
  full text, date, and topic — since every one of those views necessarily
  only shows a truncated snippet.

### Frontend: React + Vite + TypeScript, react-force-graph-2d

- **react-force-graph-2d** was chosen over using `d3-force` directly or
  `react-cytoscapejs` (also considered): it wraps d3-force with Canvas
  rendering and built-in zoom/pan/drag, which covers everything this graph
  view needs without hand-rolling simulation/rendering code or pulling in a
  heavier graph-theory library than the app requires.
- **TypeScript** over plain JS was a default choice (not an explicit
  back-and-forth) — Vite's standard template, and it catches API
  shape mismatches between frontend and backend at build time.
- The frontend never sees raw embeddings — it only ever talks to `/notes`,
  `/search`, and `/graph`, which return plain JSON (text, scores, cluster
  IDs, edges). All the vector math stays server-side.

---

## API reference

All endpoints except `/health` require HTTP Basic Auth credentials
*if and only if* the server has `SECOND_BRAIN_USERNAME`/`PASSWORD` set — see
[Authentication](#authentication).

| Endpoint | Method | Description |
|---|---|---|
| `/notes` | `POST` | `{"text": "..."}` → embeds and stores the note |
| `/notes` | `GET` | List all notes |
| `/search` | `GET` | `?q=...&top_k=5` → notes ranked by semantic similarity to `q` |
| `/cluster` | `POST` | Groups all notes into topics; 400 if fewer than 3 notes exist |
| `/graph` | `GET` | Notes as graph nodes (with `cluster_id`) plus similarity edges |
| `/health` | `GET` | Liveness check (never behind auth, so uptime checks don't need credentials) |

---

## Authentication

By default, **no login is required** — this app was built to run on your
own machine, and adding a password for that case would just be friction.

If you ever run the backend somewhere reachable by anyone other than you
(a VPS, a free-tier host, etc.), set both of these as environment variables
before starting it:

```bash
export SECOND_BRAIN_USERNAME=yourname
export SECOND_BRAIN_PASSWORD=a-real-password
```

Once both are set, every request to every endpoint except `/health` requires
HTTP Basic Auth credentials — the server checks them with
`secrets.compare_digest` (constant-time comparison, avoiding timing attacks)
and returns `401` otherwise.

The frontend adapts automatically: on load, it makes one request to see
whether the backend accepts it. If auth isn't configured, nothing changes.
If it is, you'll see a login form (`LoginGate.tsx`) before the app renders;
credentials are kept in `sessionStorage` (cleared when you close the tab)
and sent as a `Basic` `Authorization` header on every request afterward —
never in a cookie, never persisted to disk.

**What this does and doesn't protect against:** Basic Auth is a real
barrier against a random person finding the URL and reading your notes,
but the credentials are only base64-encoded, not encrypted, so this is only
meaningful over **HTTPS**. Most of the small hosts suited to this app
(Fly.io, Render, Railway) provide HTTPS by default — don't run this with
auth enabled over plain HTTP on the open internet.

---

## Running it locally

You need **two things running at once**: the backend (FastAPI) and the
frontend (Vite dev server), each in its own terminal window. Leave both
windows open while you use the app.

### 1. Backend

From the project root (`second-brain/`):

```bash
python -m venv .venv          # first time only
```

Then install dependencies and start the server — the exact commands depend
on your shell:

<details>
<summary><strong>Windows PowerShell</strong></summary>

```powershell
.venv\Scripts\Activate.ps1
pip install -r requirements.txt   # first time only
uvicorn app.main:app --reload
```

If PowerShell refuses to run `Activate.ps1` with a "running scripts is
disabled on this system" error, that's Windows' script execution policy —
you don't need to change it. Just call the venv's Python directly instead,
skipping activation entirely:

```powershell
.venv\Scripts\python.exe -m pip install -r requirements.txt   # first time only
.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```
</details>

<details>
<summary><strong>Windows cmd.exe</strong></summary>

```cmd
.venv\Scripts\activate.bat
pip install -r requirements.txt   & rem first time only
uvicorn app.main:app --reload
```
</details>

<details>
<summary><strong>macOS / Linux / Git Bash</strong></summary>

```bash
source .venv/Scripts/activate    # Git Bash on Windows
# or: source .venv/bin/activate  # macOS/Linux
pip install -r requirements.txt  # first time only
uvicorn app.main:app --reload
```
</details>

Wait for `Uvicorn running on http://127.0.0.1:8000`. Leave this window open —
that's your backend server. The first time you ingest a note, it'll download
the embedding model (~80MB, one-time; needs internet). After that it runs
fully offline.

### 2. Frontend

In a **second** terminal window, from `second-brain/frontend/`:

```bash
npm install   # first time only
npm run dev
```

In PowerShell specifically, if plain `npm run dev` fails with a "running
scripts is disabled" error (same root cause as above — `npm` is a `.ps1`
script wrapper on Windows), use the `.cmd` version instead:

```powershell
npm.cmd run dev
```

Wait for `Local: http://localhost:5173/`. Leave this window open too.

### 3. Open the app

In your browser, go to **http://localhost:5173**. That's the app.
`http://127.0.0.1:8000` (the backend) is not something you visit directly —
the frontend talks to it behind the scenes.

By default the frontend expects the backend at `http://127.0.0.1:8000`. To
point it elsewhere (e.g. a different port), copy `frontend/.env.example` to
`frontend/.env` and set `VITE_API_BASE_URL`. If you also run the frontend on
a non-default host/port, set `SECOND_BRAIN_CORS_ORIGINS` (comma-separated)
as an environment variable before starting the backend, or the browser will
block the requests as cross-origin.

### Bulk-loading notes

To load a folder of `.txt` files as notes in one go (handy for trying the
app out with real data) with the backend running:

```bash
python scripts/load_notes.py /path/to/folder-of-txt-files
```

---

## Deploying: backend on Render, frontend on GitHub Pages

GitHub Pages only serves static files, so it can host the built frontend but
not the Python backend. This deploys the backend to Render (free web
service tier) and the frontend to GitHub Pages, wired together.

**Before doing this, read [Authentication](#authentication) and set
`SECOND_BRAIN_USERNAME`/`PASSWORD`** — once the backend has a public URL,
anyone who finds it can read and add to your notes without auth enabled.

**A real caveat with Render's free tier:** its disk is not guaranteed to
survive every redeploy (pushing a code change spins up a fresh container).
Use `scripts/backup_notes.py` before pushing changes to a deployed backend,
and `scripts/restore_notes.py` to bring notes back if a deploy wipes them.
This is exactly why those two scripts exist.

### 1. Push this repo to GitHub

```bash
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin master
```

### 2. Deploy the backend to Render

1. Sign up at [render.com](https://render.com) and connect your GitHub account.
2. New → Blueprint → pick this repo. Render reads `render.yaml` (already in
   this repo) and configures the build/start commands automatically.
3. When prompted for the env vars it's asking for (`SECOND_BRAIN_USERNAME`,
   `SECOND_BRAIN_PASSWORD`, `SECOND_BRAIN_CORS_ORIGINS`), fill in a
   username/password of your choosing. Leave `SECOND_BRAIN_CORS_ORIGINS`
   blank for now — you'll set it in step 4.
4. Once deployed, copy the service's URL (looks like
   `https://second-brain-backend-xxxx.onrender.com`).

The free tier spins the service down after ~15 minutes of inactivity; the
next request after that takes 30-60 seconds to wake it back up. That's
normal, not broken.

### 3. Enable GitHub Pages and point it at the backend

1. In the GitHub repo: Settings → Pages → Source → **GitHub Actions**.
2. Settings → Secrets and variables → Actions → Variables → add a repository
   variable named `BACKEND_URL` set to the Render URL from step 2.
3. Push to `main`/`master` (or re-run the "Deploy frontend to GitHub Pages"
   workflow from the Actions tab) — `.github/workflows/deploy-pages.yml`
   builds the frontend with that URL baked in and publishes it.
4. Your app is now live at `https://<your-username>.github.io/<repo-name>/`.

### 4. Close the loop: let the backend accept requests from that URL

Back in Render, set `SECOND_BRAIN_CORS_ORIGINS` to your GitHub Pages URL
from step 3 (e.g. `https://<your-username>.github.io`) and redeploy. Until
this is set, the browser will block the frontend's requests as
cross-origin, even though both sides are technically reachable.

---

## Tests

```bash
# backend (from second-brain/)
pytest

# frontend (from second-brain/frontend/)
npm test
```

38 backend tests cover storage round-tripping, embedding shape/similarity
behavior, the KMeans auto-k logic, similarity-edge construction, HTTP Basic
Auth (enabled/disabled, correct/incorrect/missing credentials), each
endpoint's happy path and edge cases (empty input, too few notes to
cluster), and a concurrency regression test (see below). 34 frontend tests
cover each component's loading/success/error states, the login gate's
three paths (no auth needed / needs login / backend unreachable), and
click-to-detail wiring, with the API layer mocked.

**Why there's a concurrency test:** an early version of this app passed
every test above yet still broke the moment it was driven through a real
browser — `sqlite3.ProgrammingError: SQLite objects created in a thread can
only be used in that same thread`. FastAPI can run a sync dependency's
setup and the endpoint body on different threadpool threads for the same
request, which trips SQLite's default same-thread check under real
concurrency (exactly what happens when a page load fires several requests
in parallel). The fix was `check_same_thread=False` on the connection (each
request still gets its own dedicated connection, never shared across
threads); `tests/test_concurrency.py` hits all three endpoints from a
thread pool to catch a regression here, since single-request tests don't
reliably reproduce it.

---

## Known limitations

- **Clustering and the graph recompute from scratch on every call.** Fine
  at personal-notebook scale (hundreds to low thousands of notes); would
  need incremental clustering or caching to stay fast at much larger scale.
- **Cluster IDs aren't stable across reruns** (see above) — topic colors in
  the graph can shift after adding a single new note, even when the
  underlying grouping barely changed.
- **Single-user, even with auth enabled.** HTTP Basic Auth (see
  [Authentication](#authentication)) keeps strangers out if you deploy this
  somewhere reachable, but there's still only one shared username/password,
  no per-user accounts or note ownership, and no concurrent-writer story
  beyond SQLite's default busy-timeout handling.
- **No note editing or deletion yet** — only add, search, list, and
  cluster.
