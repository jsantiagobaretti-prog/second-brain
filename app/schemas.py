from pydantic import BaseModel, Field, field_validator


class NoteIn(BaseModel):
    text: str = Field(min_length=1, max_length=20_000)

    @field_validator("text")
    @classmethod
    def strip_and_reject_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("text must not be blank")
        return stripped


class NoteOut(BaseModel):
    id: int
    text: str
    created_at: str
    cluster_id: int | None = None


class SearchResult(BaseModel):
    id: int
    text: str
    created_at: str
    cluster_id: int | None = None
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


class GraphNode(BaseModel):
    id: int
    text: str
    created_at: str
    cluster_id: int | None = None


class GraphEdge(BaseModel):
    source: int
    target: int
    weight: float


class GraphResponse(BaseModel):
    nodes: list[GraphNode]
    edges: list[GraphEdge]
    k: int
    silhouette_score: float | None = None
