import numpy as np

DEFAULT_TOP_K_NEIGHBORS = 5
DEFAULT_MIN_SIMILARITY = 0.25


def build_similarity_edges(
    embeddings: np.ndarray,
    ids: list[int],
    top_k: int = DEFAULT_TOP_K_NEIGHBORS,
    min_similarity: float = DEFAULT_MIN_SIMILARITY,
) -> list[tuple[int, int, float]]:
    """Connects each note to its top-k most similar other notes (cosine similarity,
    via dot product since embeddings are L2-normalized), dropping weak edges below
    min_similarity and de-duplicating the two directions of each pair.

    Top-k (rather than an all-pairs threshold) keeps the graph sparse and readable
    as note counts grow, instead of an O(n^2) hairball.
    """
    n = embeddings.shape[0]
    if n < 2:
        return []

    similarity = embeddings @ embeddings.T
    np.fill_diagonal(similarity, -np.inf)

    edges: list[tuple[int, int, float]] = []
    seen: set[tuple[int, int]] = set()
    k = min(top_k, n - 1)
    for i in range(n):
        neighbor_idx = np.argpartition(similarity[i], -k)[-k:]
        for j in neighbor_idx:
            score = float(similarity[i, j])
            if score < min_similarity:
                continue
            key = (min(ids[i], ids[j]), max(ids[i], ids[j]))
            if key in seen:
                continue
            seen.add(key)
            edges.append((key[0], key[1], score))

    return edges
