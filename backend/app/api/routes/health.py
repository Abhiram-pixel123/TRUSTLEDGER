from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.core.exceptions import HindsightUnavailable
from app.database.connection import engine
from app.services.hindsight_service import HindsightService

router = APIRouter()


@router.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/health/ready", tags=["health"])
def readiness(request: Request) -> dict[str, object]:
    dependencies: dict[str, dict[str, str]] = {}
    database_dependency = (
        "postgres" if engine.dialect.name == "postgresql" else "database"
    )
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        dependencies[database_dependency] = {"status": "ok"}
    except SQLAlchemyError:
        dependencies[database_dependency] = {"status": "unavailable"}

    try:
        hindsight: HindsightService = request.app.state.hindsight_service
        dependencies["hindsight"] = hindsight.check_status()
    except HindsightUnavailable:
        dependencies["hindsight"] = {"status": "unavailable"}

    ready = all(
        dependency.get("status") == "ok" for dependency in dependencies.values()
    )
    if not ready:
        raise HTTPException(
            status_code=503,
            detail={"status": "not_ready", "dependencies": dependencies},
        )
    return {"status": "ready", "dependencies": dependencies}
