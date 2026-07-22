import numpy as np

from app.config import EMBEDDING_DIM
from app.embeddings import cosine_similarities, embed_text, embed_texts


def test_embed_text_shape_and_normalization():
    vec = embed_text("The quick brown fox jumps over the lazy dog")

    assert vec.shape == (EMBEDDING_DIM,)
    assert vec.dtype == np.float32
    np.testing.assert_allclose(np.linalg.norm(vec), 1.0, atol=1e-5)


def test_semantically_similar_texts_are_closer_than_unrelated():
    hiking = embed_text("I went hiking in the mountains this weekend")
    trails = embed_text("Exploring nature trails outdoors is my favorite hobby")
    unrelated = embed_text("The stock market fell sharply on Tuesday")

    matrix = np.stack([trails, unrelated])
    scores = cosine_similarities(hiking, matrix)

    assert scores[0] > scores[1]


def test_embed_texts_batches_consistently_with_embed_text():
    texts = ["first note", "second note"]
    batch = embed_texts(texts)
    individual = np.stack([embed_texts([t])[0] for t in texts])

    np.testing.assert_allclose(batch, individual, atol=1e-5)
