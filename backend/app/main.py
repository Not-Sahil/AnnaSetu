import asyncio
from contextlib import asynccontextmanager
import logging
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.routers import analytics, flags, health, matching, v2_ai_routing, v2_core, v2_ecosystem
from app.services.scheduler_service import run_expiry_loop

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("annasetu.api")

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    task = asyncio.create_task(run_expiry_loop(settings, interval_seconds=300))
    try:
        yield
    finally:
        task.cancel()


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    lifespan=lifespan,
    description=(
        "AnnaSetu Backend API — Intelligent Location-Based Matching Engine, "
        "Food Safety Screening, and Environmental Impact Analytics."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected internal error occurred."},
    )


app.include_router(health.router)
app.include_router(matching.router)
app.include_router(analytics.router)
app.include_router(flags.router)
app.include_router(v2_core.router)
app.include_router(v2_ai_routing.router)
app.include_router(v2_ecosystem.router)

