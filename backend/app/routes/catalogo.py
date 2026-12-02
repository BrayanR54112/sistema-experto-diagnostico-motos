"""Endpoints de consulta del catálogo: casos de demostración y reglas."""

from __future__ import annotations

from fastapi import APIRouter

from app.schemas.consulta import CasosResponse, ReglasResponse
from app.services import consulta_service

router = APIRouter(prefix="/api", tags=["catalogo"])


@router.get(
    "/casos",
    response_model=CasosResponse,
    summary="Listar los casos de demostración",
)
def listar_casos() -> CasosResponse:
    """Devuelve los casos originales disponibles en `Proyecto1_Sustentacion/casos/`."""
    return consulta_service.listar_casos()


@router.get(
    "/reglas",
    response_model=ReglasResponse,
    summary="Listar las reglas de la base de conocimiento",
)
def listar_reglas() -> ReglasResponse:
    """Devuelve las 12 reglas de `bc.json` ordenadas por prioridad descendente."""
    return consulta_service.listar_reglas()
