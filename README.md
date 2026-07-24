# Second Brain

Local semantic notes app: paste in notes, search them by meaning (not keywords), and
see them auto-grouped into topic clusters on a force-directed graph. Embeddings run
fully locally via `sentence-transformers` (all-MiniLM-L6-v2); storage is a single
SQLite file. FastAPI backend, React + Vite frontend.

## Backend setup

```bash
python -m venv .venv
source .venv/Scripts/activate   # Windows Git Bash; use .venv\Scripts\activate on cmd/PowerShell
pip install -r requirements.txt
uvicorn app.main:app --reload   # http://127.0.0.1:8000
```

## Frontend setup

```bash
cd frontend
npm install
npm run dev                     # http://localhost:5173, talks to the backend above
```

## Endpoints

- `POST /notes` — `{"text": "..."}` → stores the note and its embedding
- `GET /notes` — list all stored notes
- `GET /search?q=...&top_k=5` — semantic search by cosine similarity
- `POST /cluster` — groups all notes into topics (KMeans, auto-picks k via silhouette score)
- `GET /graph` — notes as graph nodes (with cluster_id) plus similarity edges, for the frontend's graph view

## Bulk-loading notes

```bash
python scripts/load_notes.py /path/to/folder-of-txt-files
```

## Tests

```bash
pytest                          # backend
cd frontend && npm test         # frontend (Vitest + Testing Library)
```
