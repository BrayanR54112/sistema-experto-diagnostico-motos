"""Punto de entrada del backend FastAPI para el sistema experto."""

from __future__ import annotations

import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes.catalogo import router as catalogo_router
from app.routes.consultas import router as consultas_router


def _obtener_origenes_cors() -> list[str]:
    """Lee orígenes permitidos desde `ALLOWED_ORIGINS` (coma-separados) + desarrollo local."""
    por_defecto = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
    env_origins = os.getenv("ALLOWED_ORIGINS", "").strip()
    if not env_origins:
        return por_defecto
    extras = [o.strip().rstrip("/") for o in env_origins.split(",") if o.strip()]
    return list(dict.fromkeys(por_defecto + extras))


app = FastAPI(
    title="Sistema Experto - Diagnóstico de Fallas en Motocicletas Carburadas",
    description=(
        "API backend para la adaptación web del sistema experto de diagnóstico "
        "de fallas en motocicletas carburadas a gasolina."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_obtener_origenes_cors(),
    allow_origin_regex=os.getenv("ALLOWED_ORIGIN_REGEX", r"https://.*\.vercel\.app"),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(catalogo_router)
app.include_router(consultas_router)


@app.get("/", tags=["general"])
def root() -> dict[str, str]:
    """Devuelve información básica y el estado del servicio."""
    return {
        "project": "Sistema Experto - Diagnóstico de Fallas en Motocicletas Carburadas",
        "status": "ok",
        "message": "Backend FastAPI operativo con motor de inferencia integrado.",
    }


@app.get("/health", tags=["general"])
def health() -> dict[str, str]:
    """Endpoint de verificación de salud del servicio."""
    return {"status": "ok"}
