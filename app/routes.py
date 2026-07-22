import sqlite3
from typing import Iterator

import numpy as np
from fastapi import APIRouter, Depends, HTTPException, Query

from app import db
from app.clustering import MIN_NOTES_TO_CLUSTER, find_best_clustering
from app.embeddings import cosine_similarities, embed_text
from app.schemas import (
    ClusterGroup,
    ClusterResponse,
    NoteIn,
    NoteOut,
    SearchResponse,
    SearchResult,
)

router = APIRouter()


def get_db() -> Iterator[sqlite3.Connection]:
    conn = db.get_connection()
    try:
        yield conn
    finally:
        conn.close()


def _row_to_note_out(row: sqlite3.Row) -> NoteOut:
    return NoteOut(
        id=row["id"],
        text=row["text"],
        created_at=row["created_at"],
        cluster_id=row["cluster_id"],
    )


@router.post("/notes", response_model=NoteOut, status_code=201)
def ingest_note(note_in: NoteIn, conn: sqlite3.Connection = Depends(get_db)) -> NoteOut:
    embedding = embed_text(note_in.text)
    row = db.insert_note(conn, note_in.text, embedding)
    return _row_to_note_out(row)


@router.get("/notes", response_model=list[NoteOut])
def list_notes(conn: sqlite3.Connection = Depends(get_db)) -> list[NoteOut]:
    return [_row_to_note_out(row) for row in db.get_all_notes(conn)]


@router.get("/search", response_model=SearchResponse)
def search_notes(
    q: str = Query(min_length=1),
    top_k: int = Query(default=5, ge=1, le=100),
    conn: sqlite3.Connection = Depends(get_db),
) -> SearchResponse:
    rows = db.get_all_notes(conn)
    if not rows:
        return SearchResponse(query=q, results=[])

    query_embedding = embed_text(q)
    matrix = np.stack([db.row_embedding(row) for row in rows])
    scores = cosine_similarities(query_embedding, matrix)

    ranked = sorted(zip(rows, scores), key=lambda pair: pair[1], reverse=True)[:top_k]
    results = [
        SearchResult(id=row["id"], text=row["text"], created_at=row["created_at"], score=float(score))
        for row, score in ranked
    ]
    return SearchResponse(query=q, results=results)


@router.post("/cluster", response_model=ClusterResponse)
def cluster_notes(conn: sqlite3.Connection = Depends(get_db)) -> ClusterResponse:
    rows = db.get_all_notes(conn)
    if len(rows) < MIN_NOTES_TO_CLUSTER:
        raise HTTPException(
            status_code=400,
            detail=f"Need at least {MIN_NOTES_TO_CLUSTER} notes to form clusters, have {len(rows)}",
        )

    matrix = np.stack([db.row_embedding(row) for row in rows])
    labels, best_k, best_score = find_best_clustering(matrix)

    id_to_cluster = {row["id"]: int(label) for row, label in zip(rows, labels)}
    db.set_cluster_ids(conn, id_to_cluster)

    groups: dict[int, list[NoteOut]] = {}
    for row, label in zip(rows, labels):
        note = _row_to_note_out(row)
        note.cluster_id = int(label)
        groups.setdefault(int(label), []).append(note)

    clusters = [
        ClusterGroup(cluster_id=cluster_id, notes=notes)
        for cluster_id, notes in sorted(groups.items())
    ]
    return ClusterResponse(k=best_k, silhouette_score=best_score, clusters=clusters)
