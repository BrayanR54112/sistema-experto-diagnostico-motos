"""Endpoints REST para el ciclo de vida de consultas del sistema experto."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Body, HTTPException, status

from app.schemas.consulta import (
    ConsultaEstadoResponse,
    CrearConsultaRequest,
    EliminarConsultaResponse,
    PorqueResponse,
    ResponderRequest,
)
from app.services import consulta_service
from app.services.consulta_service import (
    CasoNoEncontradoError,
    ConsultaFinalizadaError,
    RespuestaInvalidaError,
    SesionNoEncontradaError,
)

router = APIRouter(prefix="/api/consultas", tags=["consultas"])


@router.post(
    "",
    response_model=ConsultaEstadoResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Iniciar una nueva consulta",
)
def crear_consulta(
    payload: Optional[CrearConsultaRequest] = Body(default=None),
) -> ConsultaEstadoResponse:
    """Inicia una consulta manual o precargada con un caso de demostración."""
    caso_id = payload.caso_id if payload is not None else None
    try:
        return consulta_service.crear_consulta(caso_id=caso_id)
    except CasoNoEncontradoError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)
        ) from exc


@router.get(
    "/{session_id}",
    response_model=ConsultaEstadoResponse,
    summary="Obtener estado actual de la consulta",
)
def obtener_consulta(session_id: str) -> ConsultaEstadoResponse:
    """Devuelve la pregunta pendiente o el resultado final de la sesión."""
    try:
        return consulta_service.obtener_consulta(session_id)
    except SesionNoEncontradaError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)
        ) from exc


@router.post(
    "/{session_id}/responder",
    response_model=ConsultaEstadoResponse,
    summary="Responder la pregunta pendiente",
)
def responder_pregunta(
    session_id: str, payload: ResponderRequest
) -> ConsultaEstadoResponse:
    """Valida y registra una respuesta y avanza el motor de inferencia."""
    try:
        return consulta_service.responder_pregunta(session_id, payload)
    except SesionNoEncontradaError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)
        ) from exc
    except ConsultaFinalizadaError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(exc)
        ) from exc
    except RespuestaInvalidaError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
        ) from exc


@router.get(
    "/{session_id}/porque",
    response_model=PorqueResponse,
    summary="Obtener la explicación 'por qué' de la pregunta actual",
)
def obtener_porque(session_id: str) -> PorqueResponse:
    """Explica por qué el motor está formulando la pregunta pendiente."""
    try:
        return consulta_service.obtener_porque(session_id)
    except SesionNoEncontradaError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)
        ) from exc
    except ConsultaFinalizadaError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(exc)
        ) from exc


@router.delete(
    "/{session_id}",
    response_model=EliminarConsultaResponse,
    summary="Eliminar una sesión de consulta",
)
def eliminar_consulta(session_id: str) -> EliminarConsultaResponse:
    """Elimina la sesión en memoria."""
    try:
        return consulta_service.eliminar_consulta(session_id)
    except SesionNoEncontradaError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)
        ) from exc
