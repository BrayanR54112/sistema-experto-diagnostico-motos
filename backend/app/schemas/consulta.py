"""Esquemas Pydantic para consultas, preguntas, explicaciones y catálogo."""

from __future__ import annotations

from typing import Any, Literal, Optional, Union

from pydantic import BaseModel, Field, field_validator


class OpcionPregunta(BaseModel):
    valor: str
    etiqueta: str


class SugerenciaCaso(BaseModel):
    valor: Union[str, int, float]
    cf: float
    cf_porcentaje: int
    origen: str = ""


class PreguntaActual(BaseModel):
    hecho: str
    pregunta: str
    corto: str
    tipo: Literal["opciones", "numerico"]
    opciones: list[OpcionPregunta] = Field(default_factory=list)
    regla_id: Optional[str] = None
    sugerencia_caso: Optional[SugerenciaCaso] = None


class HistorialItem(BaseModel):
    hecho: str
    pregunta: str
    valor: Union[str, int, float]
    valor_etiqueta: str
    cf: float
    cf_porcentaje: int
    cf_texto: str
    origen: str = ""
    regla_id: Optional[str] = None


class CondicionEvaluada(BaseModel):
    hecho: str
    operador: str
    esperado: Union[str, int, float]
    expresion: str
    valor_dado: Union[str, int, float]
    cf: float
    cf_texto: str


class ReglaCandidata(BaseModel):
    id: str
    prioridad: int
    cf_regla: float
    cf_regla_texto: str
    cf_final: float
    cf_final_texto: str
    diagnostico_codigo: str
    diagnostico_nombre: str
    diagnostico_texto: str
    atencion: Literal["casa", "taller"]
    porque_regla: str
    condiciones: list[CondicionEvaluada]


class ReglaDescartada(BaseModel):
    id: str
    prioridad: int
    cf_regla: float
    cf_regla_texto: str
    diagnostico_codigo: str
    diagnostico_nombre: str
    hecho_fallido: str
    motivo: str
    indice_condicion: int


class DiagnosticoPrincipal(BaseModel):
    codigo: str
    nombre: str
    texto: str
    atencion: Literal["casa", "taller"]
    regla_id: str
    prioridad: int
    cf: float
    cf_texto: str


class DatoConDuda(BaseModel):
    hecho: str
    cf: float
    cf_texto: str


class ResultadoConsulta(BaseModel):
    tipo: Literal["concluye", "conflicto", "sin_conclusion"]
    diagnostico_principal: Optional[DiagnosticoPrincipal] = None
    candidatas: list[ReglaCandidata] = Field(default_factory=list)
    descartadas: list[ReglaDescartada] = Field(default_factory=list)
    datos_con_duda: list[DatoConDuda] = Field(default_factory=list)
    explicacion_como: str


class CrearConsultaRequest(BaseModel):
    caso_id: Optional[str] = Field(
        default=None,
        description="Identificador o rol del caso precargado opcional (ej. 'caso_01_concluye' o 'concluye').",
    )


class ResponderRequest(BaseModel):
    hecho: str = Field(..., min_length=1, description="Identificador del hecho respondido.")
    valor: Union[str, int, float] = Field(..., description="Valor elegido o numérico.")
    cf: float = Field(
        default=1.0,
        ge=0.0,
        le=1.0,
        description="Factor de certeza de la respuesta entre 0.0 y 1.0.",
    )
    origen: Optional[str] = Field(
        default=None,
        description="Origen opcional del dato; si se omite en un caso precargado, conserva el origen del caso.",
    )

    @field_validator("valor", "cf", mode="before")
    @classmethod
    def _rechazar_booleano(cls, value: Any) -> Any:
        if isinstance(value, bool):
            raise ValueError("No se aceptan valores booleanos para este campo.")
        return value


class ConsultaEstadoResponse(BaseModel):
    session_id: str
    estado: Literal["en_curso", "finalizada"]
    caso_id: Optional[str] = None
    caso_nombre: Optional[str] = None
    umbral_cf: float
    pregunta_actual: Optional[PreguntaActual] = None
    historial: list[HistorialItem] = Field(default_factory=list)
    resultado: Optional[ResultadoConsulta] = None


class PremisaEstado(BaseModel):
    hecho: str
    operador: str
    esperado: Union[str, int, float]
    expresion: str
    estado: Literal["falta", "conocido", "pendiente"]
    valor_actual: Optional[Union[str, int, float]] = None


class PorqueResponse(BaseModel):
    session_id: str
    hecho: str
    pregunta: str
    regla_id: Optional[str] = None
    regla_prioridad: Optional[int] = None
    diagnostico_objetivo_codigo: Optional[str] = None
    diagnostico_objetivo_nombre: Optional[str] = None
    premisas: list[PremisaEstado] = Field(default_factory=list)
    explicacion_porque: str


class EliminarConsultaResponse(BaseModel):
    session_id: str
    eliminada: bool
    mensaje: str


class CasoResumen(BaseModel):
    id: str
    rol: str
    caso: str
    total_hechos: int
    hechos: dict[str, dict[str, Any]]


class CasosResponse(BaseModel):
    total: int
    casos: list[CasoResumen]


class ReglaCondicion(BaseModel):
    hecho: str
    operador: str
    valor: Union[str, int, float]
    expresion: str


class ReglaCatalogo(BaseModel):
    id: str
    prioridad: int
    cf: float
    cf_texto: str
    si: list[ReglaCondicion]
    entonces_clave: str
    entonces_valor: str
    diagnostico_nombre: str
    diagnostico_texto: str
    atencion: Literal["casa", "taller"]
    porque: str


class ReglasResponse(BaseModel):
    nombre_bc: str
    umbral_cf: float
    total: int
    reglas: list[ReglaCatalogo]
