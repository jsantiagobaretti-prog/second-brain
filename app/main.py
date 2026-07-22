from fastapi import FastAPI

from app.routes import router

app = FastAPI(title="Second Brain", description="Local semantic notes app")
app.include_router(router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
