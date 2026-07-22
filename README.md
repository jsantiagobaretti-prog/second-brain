# Second Brain

Local semantic notes app: paste in notes, search them by meaning (not keywords), and
auto-group them into topic clusters. Embeddings run fully locally via
`sentence-transformers` (all-MiniLM-L6-v2); storage is a single SQLite file.

## Setup

```bash
python -m venv .venv
source .venv/Scripts/activate   # Windows Git Bash; use .venv\Scripts\activate on cmd/PowerShell
pip install -r requirements.txt
```

## Run

```bash
uvicorn app.main:app --reload
```

## Endpoints

- `POST /notes` — `{"text": "..."}` → stores the note and its embedding
- `GET /notes` — list all stored notes
- `GET /search?q=...&top_k=5` — semantic search by cosine similarity
- `POST /cluster` — groups all notes into topics (KMeans, auto-picks k via silhouette score)

## Tests

```bash
pytest
```
