import numpy as np

from app.graph import build_similarity_edges


def _normalize(matrix: np.ndarray) -> np.ndarray:
    return matrix / np.linalg.norm(matrix, axis=1, keepdims=True)


def test_no_edges_for_fewer_than_two_notes():
    assert build_similarity_edges(np.zeros((1, 4), dtype=np.float32), [1]) == []


def test_connects_similar_notes_and_skips_dissimilar_ones():
    embeddings = _normalize(
        np.array(
            [
                [1.0, 0.0],
                [0.99, 0.01],
                [-1.0, 0.0],
            ],
            dtype=np.float32,
        )
    )
    ids = [10, 20, 30]

    edges = build_similarity_edges(embeddings, ids, top_k=2, min_similarity=0.5)

    pairs = {(e[0], e[1]) for e in edges}
    assert (10, 20) in pairs
    assert (10, 30) not in pairs
    assert (20, 30) not in pairs


def test_edges_are_not_duplicated_in_both_directions():
    embeddings = _normalize(np.array([[1.0, 0.0], [0.9, 0.1]], dtype=np.float32))

    edges = build_similarity_edges(embeddings, [1, 2], top_k=5, min_similarity=0.0)

    assert len(edges) == 1


def test_respects_min_similarity_floor():
    embeddings = _normalize(np.array([[1.0, 0.0], [0.0, 1.0]], dtype=np.float32))

    edges = build_similarity_edges(embeddings, [1, 2], top_k=5, min_similarity=0.5)

    assert edges == []
