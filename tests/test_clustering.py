import numpy as np
import pytest

from app.clustering import MIN_NOTES_TO_CLUSTER, find_best_clustering


def test_raises_when_too_few_notes():
    embeddings = np.random.rand(2, 384).astype(np.float32)
    with pytest.raises(ValueError):
        find_best_clustering(embeddings)


def test_finds_two_well_separated_blobs():
    rng = np.random.default_rng(0)
    blob_a = rng.normal(loc=0.0, scale=0.01, size=(5, 8))
    blob_b = rng.normal(loc=5.0, scale=0.01, size=(5, 8))
    embeddings = np.vstack([blob_a, blob_b]).astype(np.float32)

    labels, best_k, best_score = find_best_clustering(embeddings, k_min=2, k_max=5)

    assert best_k == 2
    assert best_score > 0.9
    # every point in a blob shares a label, and the two blobs differ
    assert len(set(labels[:5])) == 1
    assert len(set(labels[5:])) == 1
    assert labels[0] != labels[5]


def test_respects_min_notes_constant():
    assert MIN_NOTES_TO_CLUSTER == 3
