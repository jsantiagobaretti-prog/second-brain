import sqlite3
from typing import Iterator

import numpy as np
from fastapi import APIRouter, Depends, HTTPException, Query

from app import db
from app.clustering import MIN_NOTES_TO_CLUSTER, find_best_clustering
from app.embeddings import cosine_similarities, embed_text
from app.graph import build_similarity_edges
from app.schemas import (
    ClusterGroup,
    ClusterResponse,
    GraphEdge,
    GraphNode,
    GraphResponse,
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
        SearchResult(
            id=row["id"],
            text=row["text"],
            created_at=row["created_at"],
            cluster_id=row["cluster_id"],
            score=float(score),
        )
        for row, score in ranked
    ]
    return SearchResponse(query=q, results=results)


def _compute_and_persist_clusters(
    conn: sqlite3.Connection, rows: list[sqlite3.Row], matrix: np.ndarray
) -> tuple[dict[int, int], int, float | None]:
    """Shared by /cluster and /graph so both agree on the same cluster assignment.
    Returns an empty mapping (k=0, score=None) below the minimum note count instead
    of raising, since /graph should degrade gracefully for small note collections."""
    if len(rows) < MIN_NOTES_TO_CLUSTER:
        return {}, 0, None

    labels, best_k, best_score = find_best_clustering(matrix)
    id_to_cluster = {row["id"]: int(label) for row, label in zip(rows, labels)}
    db.set_cluster_ids(conn, id_to_cluster)
    return id_to_cluster, best_k, best_score


@router.post("/cluster", response_model=ClusterResponse)
def cluster_notes(conn: sqlite3.Connection = Depends(get_db)) -> ClusterResponse:
    rows = db.get_all_notes(conn)
    if len(rows) < MIN_NOTES_TO_CLUSTER:
        raise HTTPException(
            status_code=400,
            detail=f"Need at least {MIN_NOTES_TO_CLUSTER} notes to form clusters, have {len(rows)}",
        )

    matrix = np.stack([db.row_embedding(row) for row in rows])
    id_to_cluster, best_k, best_score = _compute_and_persist_clusters(conn, rows, matrix)

    groups: dict[int, list[NoteOut]] = {}
    for row in rows:
        note = _row_to_note_out(row)
        note.cluster_id = id_to_cluster[row["id"]]
        groups.setdefault(note.cluster_id, []).append(note)

    clusters = [
        ClusterGroup(cluster_id=cluster_id, notes=notes)
        for cluster_id, notes in sorted(groups.items())
    ]
    return ClusterResponse(k=best_k, silhouette_score=best_score, clusters=clusters)


@router.get("/graph", response_model=GraphResponse)
def get_graph(conn: sqlite3.Connection = Depends(get_db)) -> GraphResponse:
    rows = db.get_all_notes(conn)
    if not rows:
        return GraphResponse(nodes=[], edges=[], k=0, silhouette_score=None)

    matrix = np.stack([db.row_embedding(row) for row in rows])
    ids = [row["id"] for row in rows]

    id_to_cluster, best_k, best_score = _compute_and_persist_clusters(conn, rows, matrix)

    nodes = [
        GraphNode(
            id=row["id"],
            text=row["text"],
            created_at=row["created_at"],
            cluster_id=id_to_cluster.get(row["id"]),
        )
        for row in rows
    ]
    edges = [
        GraphEdge(source=source, target=target, weight=weight)
        for source, target, weight in build_similarity_edges(matrix, ids)
    ]
    return GraphResponse(nodes=nodes, edges=edges, k=best_k, silhouette_score=best_score)
