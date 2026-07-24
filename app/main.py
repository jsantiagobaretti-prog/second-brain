from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.auth import require_auth
from app.config import get_cors_origins
from app.routes import router

app = FastAPI(title="Second Brain", description="Local semantic notes app")

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_methods=["*"],
    allow_headers=["*"],
)

# /health is intentionally left outside this dependency so uptime checks
# and load balancers can hit it without credentials.
app.include_router(router, dependencies=[Depends(require_auth)])


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
