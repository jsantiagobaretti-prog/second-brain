import threading
from functools import lru_cache

import numpy as np
from sentence_transformers import SentenceTransformer

from app.config import EMBEDDING_MODEL_NAME

_model_load_lock = threading.Lock()


@lru_cache(maxsize=1)
def _load_model() -> SentenceTransformer:
    """Prefers the local HF cache so inference never depends on network
    availability once the model has been downloaded once; falls back to a
    normal (network) load the first time it isn't cached yet."""
    try:
        return SentenceTransformer(EMBEDDING_MODEL_NAME, local_files_only=True)
    except Exception:
        return SentenceTransformer(EMBEDDING_MODEL_NAME)


def get_model() -> SentenceTransformer:
    """FastAPI's threadpool can run several requests' first calls concurrently
    before lru_cache has anything cached, which would otherwise load the
    ~90MB model redundantly on each of those threads. The lock makes the
    first load exclusive; every call after that hits the cache immediately."""
    with _model_load_lock:
        return _load_model()


def embed_texts(texts: list[str]) -> np.ndarray:
    model = get_model()
    embeddings = model.encode(texts, convert_to_numpy=True, normalize_embeddings=True)
    return embeddings.astype(np.float32)


def embed_text(text: str) -> np.ndarray:
    return embed_texts([text])[0]


def cosine_similarities(query: np.ndarray, matrix: np.ndarray) -> np.ndarray:
    """Both query and matrix rows are assumed L2-normalized (see embed_texts), so
    cosine similarity reduces to a plain dot product."""
    return matrix @ query
