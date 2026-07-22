import numpy as np
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score

MIN_NOTES_TO_CLUSTER = 3


def find_best_clustering(
    embeddings: np.ndarray, k_min: int = 2, k_max: int = 10, random_state: int = 42
) -> tuple[np.ndarray, int, float]:
    """Sweeps k in [k_min, k_max] (capped at n_samples - 1, the max k silhouette
    supports) and keeps the labeling with the highest silhouette score.

    Returns (labels, best_k, best_score).
    """
    n_samples = embeddings.shape[0]
    if n_samples < MIN_NOTES_TO_CLUSTER:
        raise ValueError(f"Need at least {MIN_NOTES_TO_CLUSTER} notes to form clusters")

    upper = min(k_max, n_samples - 1)
    best_k, best_score, best_labels = None, -1.0, None
    for k in range(k_min, upper + 1):
        labels = KMeans(n_clusters=k, random_state=random_state, n_init=10).fit_predict(
            embeddings
        )
        score = silhouette_score(embeddings, labels)
        if score > best_score:
            best_score, best_k, best_labels = score, k, labels

    return best_labels, best_k, best_score
