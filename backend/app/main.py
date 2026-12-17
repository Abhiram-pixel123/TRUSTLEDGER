from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.api.request_limits import RequestSizeLimitMiddleware
from app.api.routes import auth, feedback, health, incidents, investigations, memory, relationships
from app.core.config import get_settings
from app.core.exceptions import HindsightUnavailable
from app.services.hindsight_service import HindsightService

logger = logging.getLogger("trustledger")


@asynccontextmanager
async def lifespan(application: FastAPI):
    hindsight = HindsightService()
    application.state.hindsight_service = hindsight
    try:
        yield
    finally:
        hindsight.close()


app = FastAPI(
    title=get_settings().app_name,
    version="0.1.0",
    description="Organisation-isolated fraud investigation API backed by Hindsight.",
    lifespan=lifespan,
)
app.add_middleware(RequestSizeLimitMiddleware)
app.include_router(health.router, prefix="/api")
app.include_router(auth.router, prefix="/api/auth", tags=["authentication"])
app.include_router(incidents.router, prefix="/api/incidents", tags=["incidents"])
app.include_router(
    investigations.router, prefix="/api/investigations", tags=["investigations"]
)
app.include_router(memory.router, prefix="/api/memory", tags=["memory"])
app.include_router(feedback.router, prefix="/api/feedback", tags=["feedback"])
app.include_router(relationships.router, prefix="/api", tags=["relationships"])


@app.exception_handler(HindsightUnavailable)
async def hindsight_unavailable_handler(
    _: Request, exc: HindsightUnavailable
) -> JSONResponse:
    logger.warning("Hindsight operation unavailable")
    return JSONResponse(status_code=503, content={"detail": str(exc)})
