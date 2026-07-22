from pydantic import BaseModel, Field


class NoteIn(BaseModel):
    text: str = Field(min_length=1, max_length=20_000)


class NoteOut(BaseModel):
    id: int
    text: str
    created_at: str
    cluster_id: int | None = None


class SearchResult(BaseModel):
    id: int
    text: str
    created_at: str
    score: float


class SearchResponse(BaseModel):
    query: str
    results: list[SearchResult]


class ClusterGroup(BaseModel):
    cluster_id: int
    notes: list[NoteOut]


class ClusterResponse(BaseModel):
    k: int
    silhouette_score: float
    clusters: list[ClusterGroup]
