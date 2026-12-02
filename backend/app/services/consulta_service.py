"""Servicio de sesiones y capa adaptadora sobre el motor de inferencia original."""

from __future__ import annotations

import math
import threading
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Literal, Optional, Union

from app.schemas.consulta import (
    CasoResumen,
    CasosResponse,
    CondicionEvaluada,
    ConsultaEstadoResponse,
    DatoConDuda,
    DiagnosticoPrincipal,
    EliminarConsultaResponse,
    HistorialItem,
    OpcionPregunta,
    PorqueResponse,
    PreguntaActual,
    PremisaEstado,
    ReglaCandidata,
    ReglaCatalogo,
    ReglaCondicion,
    ReglaDescartada,
    ReglasResponse,
    ResponderRequest,
    ResultadoConsulta,
    SugerenciaCaso,
)
from app.services.motor_loader import (
    get_bc,
    get_motor,
    listar_casos_originales,
    obtener_caso_por_id,
)


class SesionNoEncontradaError(Exception):
    """Se lanza cuando el `session_id` no existe en memoria."""


class CasoNoEncontradoError(Exception):
    """Se lanza cuando el `caso_id` solicitado no existe."""


class ConsultaFinalizadaError(Exception):
    """Se lanza al intentar responder o pedir 'por qué' en una consulta ya terminada."""


class RespuestaInvalidaError(Exception):
    """Se lanza cuando la respuesta no corresponde al hecho pendiente o es inválida."""


@dataclass
class _ConsultaSession:
    session_id: str
    consulta: Any
    caso_id: Optional[str] = None
    caso: Optional[dict[str, Any]] = None
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))


_sessions: dict[str, _ConsultaSession] = {}
_lock = threading.Lock()


def _atencion_diagnostico(codigo: str) -> Literal["casa", "taller"]:
    return "casa" if codigo.endswith("_casa") else "taller"


def _serializar_pregunta(
    hecho: str,
    regla: Optional[dict[str, Any]],
    caso: Optional[dict[str, Any]],
) -> PreguntaActual:
    motor = get_motor()
    info = motor.HECHOS[hecho]
    es_numerico = bool(info.get("numerico"))
    opciones = [
        OpcionPregunta(valor=v, etiqueta=t)
        for v, t in info.get("opciones", [])
    ]

    sugerencia: Optional[SugerenciaCaso] = None
    if caso and hecho in caso.get("hechos", {}):
        dato = caso["hechos"][hecho]
        sugerencia = SugerenciaCaso(
            valor=dato["valor"],
            cf=float(dato["cf"]),
            cf_porcentaje=int(round(float(dato["cf"]) * 100)),
            origen=dato.get("origen", ""),
        )

    return PreguntaActual(
        hecho=hecho,
        pregunta=info["pregunta"],
        corto=info["corto"],
        tipo="numerico" if es_numerico else "opciones",
        opciones=opciones,
        regla_id=regla["id"] if regla is not None else None,
        sugerencia_caso=sugerencia,
    )


def _serializar_historial(consulta: Any) -> list[HistorialItem]:
    motor = get_motor()
    items: list[HistorialItem] = []
    for hecho, valor, cf, regla in consulta.historial:
        hecho_obj = consulta.hechos.get(hecho)
        origen = hecho_obj.origen if hecho_obj is not None else ""
        items.append(
            HistorialItem(
                hecho=hecho,
                pregunta=motor.HECHOS[hecho]["pregunta"],
                valor=valor,
                valor_etiqueta=motor.etiqueta_valor(hecho, valor),
                cf=float(cf),
                cf_porcentaje=int(round(float(cf) * 100)),
                cf_texto=motor.fc(cf),
                origen=origen,
                regla_id=regla["id"] if regla is not None else None,
            )
        )
    return items


def _serializar_resultado(consulta: Any) -> ResultadoConsulta:
    motor = get_motor()
    res = consulta.resultado()

    candidatas: list[ReglaCandidata] = []
    for regla, ev in res["candidatas"]:
        diag_codigo = regla["entonces"][1]
        diag_nombre = motor.DIAGNOSTICOS.get(diag_codigo, diag_codigo)
        condiciones: list[CondicionEvaluada] = []
        for idx, premisa in enumerate(regla["si"]):
            h, op, esperado = premisa
            _, valor_dado, cf_dado = ev["usados"][idx]
            condiciones.append(
                CondicionEvaluada(
                    hecho=h,
                    operador=op,
                    esperado=esperado,
                    expresion=motor.cumple_txt(premisa),
                    valor_dado=valor_dado,
                    cf=float(cf_dado),
                    cf_texto=motor.fc(cf_dado),
                )
            )
        candidatas.append(
            ReglaCandidata(
                id=regla["id"],
                prioridad=int(regla["prioridad"]),
                cf_regla=float(regla["cf"]),
                cf_regla_texto=motor.fc(regla["cf"]),
                cf_final=float(ev["cf"]),
                cf_final_texto=motor.fc(ev["cf"]),
                diagnostico_codigo=diag_codigo,
                diagnostico_nombre=diag_nombre,
                diagnostico_texto=motor.diag_texto(diag_codigo),
                atencion=_atencion_diagnostico(diag_codigo),
                porque_regla=regla["porque"],
                condiciones=condiciones,
            )
        )

    descartadas: list[ReglaDescartada] = []
    for regla, ev in res["descartadas"]:
        diag_codigo = regla["entonces"][1]
        diag_nombre = motor.DIAGNOSTICOS.get(diag_codigo, diag_codigo)
        descartadas.append(
            ReglaDescartada(
                id=regla["id"],
                prioridad=int(regla["prioridad"]),
                cf_regla=float(regla["cf"]),
                cf_regla_texto=motor.fc(regla["cf"]),
                diagnostico_codigo=diag_codigo,
                diagnostico_nombre=diag_nombre,
                hecho_fallido=ev.get("hecho", ""),
                motivo=ev["motivo"],
                indice_condicion=int(ev["idx"]),
            )
        )

    diagnostico_principal: Optional[DiagnosticoPrincipal] = None
    if candidatas:
        primera = candidatas[0]
        diagnostico_principal = DiagnosticoPrincipal(
            codigo=primera.diagnostico_codigo,
            nombre=primera.diagnostico_nombre,
            texto=primera.diagnostico_texto,
            atencion=primera.atencion,
            regla_id=primera.id,
            prioridad=primera.prioridad,
            cf=primera.cf_final,
            cf_texto=primera.cf_final_texto,
        )

    datos_con_duda = [
        DatoConDuda(hecho=h, cf=float(f.cf), cf_texto=motor.fc(f.cf))
        for h, f in consulta.hechos.items()
        if f.cf < 1.0 and h != "sintoma_principal"
    ]

    return ResultadoConsulta(
        tipo=res["tipo"],
        diagnostico_principal=diagnostico_principal,
        candidatas=candidatas,
        descartadas=descartadas,
        datos_con_duda=datos_con_duda,
        explicacion_como=consulta.como(),
    )


def _serializar_estado(session: _ConsultaSession) -> ConsultaEstadoResponse:
    motor = get_motor()
    consulta = session.consulta
    tipo, hecho, regla = consulta.siguiente()
    historial = _serializar_historial(consulta)

    if tipo == "fin":
        return ConsultaEstadoResponse(
            session_id=session.session_id,
            estado="finalizada",
            caso_id=session.caso_id,
            caso_nombre=session.caso["caso"] if session.caso else None,
            umbral_cf=float(motor.UMBRAL),
            pregunta_actual=None,
            historial=historial,
            resultado=_serializar_resultado(consulta),
        )

    return ConsultaEstadoResponse(
        session_id=session.session_id,
        estado="en_curso",
        caso_id=session.caso_id,
        caso_nombre=session.caso["caso"] if session.caso else None,
        umbral_cf=float(motor.UMBRAL),
        pregunta_actual=_serializar_pregunta(hecho, regla, session.caso),
        historial=historial,
        resultado=None,
    )


def _validar_y_normalizar_valor(
    hecho: str, valor: Union[str, int, float]
) -> Union[str, int, float]:
    motor = get_motor()
    info = motor.HECHOS[hecho]

    if isinstance(valor, bool):
        raise RespuestaInvalidaError(
            f"El valor para '{hecho}' no puede ser booleano."
        )

    if info.get("numerico"):
        if isinstance(valor, str):
            texto = valor.strip().replace(",", ".")
            if not texto:
                raise RespuestaInvalidaError(
                    f"El hecho numérico '{hecho}' requiere un número válido."
                )
            try:
                numero = float(texto)
            except ValueError as exc:
                raise RespuestaInvalidaError(
                    f"El valor '{valor}' no es un número válido para '{hecho}'."
                ) from exc
        elif isinstance(valor, (int, float)):
            numero = float(valor)
        else:
            raise RespuestaInvalidaError(
                f"El hecho '{hecho}' requiere un valor numérico."
            )

        if not math.isfinite(numero) or numero < 0:
            raise RespuestaInvalidaError(
                f"El valor numérico para '{hecho}' debe ser un número finito mayor o igual a 0."
            )
        return int(numero) if numero == int(numero) else numero

    # Hecho categórico con opciones cerradas
    if not isinstance(valor, str):
        raise RespuestaInvalidaError(
            f"El hecho '{hecho}' espera una opción de texto válida."
        )
    valor_limpio = valor.strip()
    validas = [v for v, _ in info.get("opciones", [])]
    if valor_limpio not in validas:
        raise RespuestaInvalidaError(
            f"Valor '{valor}' inválido para '{hecho}'. Opciones válidas: {', '.join(validas)}."
        )
    return valor_limpio


def crear_consulta(caso_id: Optional[str] = None) -> ConsultaEstadoResponse:
    """Crea una nueva sesión de consulta (manual o precargada con un caso)."""
    motor = get_motor()
    bc = get_bc()

    caso_cargado: Optional[dict[str, Any]] = None
    caso_id_resuelto: Optional[str] = None
    if caso_id is not None and caso_id.strip():
        caso_cargado = obtener_caso_por_id(caso_id)
        if caso_cargado is None:
            raise CasoNoEncontradoError(
                f"No existe un caso de demostración con identificador '{caso_id}'."
            )
        caso_id_resuelto = caso_cargado["id"]

    session = _ConsultaSession(
        session_id=str(uuid.uuid4()),
        consulta=motor.Consulta(bc),
        caso_id=caso_id_resuelto,
        caso=caso_cargado,
    )

    with _lock:
        _sessions[session.session_id] = session
        return _serializar_estado(session)


def obtener_consulta(session_id: str) -> ConsultaEstadoResponse:
    """Devuelve el estado actual de la sesión (pregunta pendiente o resultado final)."""
    with _lock:
        session = _sessions.get(session_id)
        if session is None:
            raise SesionNoEncontradaError(f"Sesión '{session_id}' no encontrada.")
        return _serializar_estado(session)


def responder_pregunta(
    session_id: str, payload: ResponderRequest
) -> ConsultaEstadoResponse:
    """Valida y registra la respuesta para la pregunta pendiente de una sesión."""
    if not math.isfinite(payload.cf) or payload.cf < 0.0 or payload.cf > 1.0:
        raise RespuestaInvalidaError(
            "El factor de certeza (cf) debe estar entre 0.0 y 1.0."
        )

    with _lock:
        session = _sessions.get(session_id)
        if session is None:
            raise SesionNoEncontradaError(f"Sesión '{session_id}' no encontrada.")

        consulta = session.consulta
        tipo, hecho_pendiente, _ = consulta.siguiente()
        if tipo == "fin":
            raise ConsultaFinalizadaError(
                "La consulta ya finalizó; no se pueden registrar más respuestas."
            )

        if payload.hecho.strip() != hecho_pendiente:
            raise RespuestaInvalidaError(
                f"La respuesta enviada corresponde a '{payload.hecho}', pero la pregunta pendiente es '{hecho_pendiente}'."
            )

        valor_normalizado = _validar_y_normalizar_valor(hecho_pendiente, payload.valor)

        if payload.origen is not None:
            origen = payload.origen
        elif session.caso and hecho_pendiente in session.caso.get("hechos", {}):
            origen = session.caso["hechos"][hecho_pendiente].get("origen", "")
        else:
            origen = ""

        consulta.responder(hecho_pendiente, valor_normalizado, float(payload.cf), origen)
        return _serializar_estado(session)


def obtener_porque(session_id: str) -> PorqueResponse:
    """Devuelve la explicación 'el porqué' de la pregunta pendiente actual."""
    motor = get_motor()
    with _lock:
        session = _sessions.get(session_id)
        if session is None:
            raise SesionNoEncontradaError(f"Sesión '{session_id}' no encontrada.")

        consulta = session.consulta
        tipo, hecho, regla = consulta.siguiente()
        if tipo == "fin":
            raise ConsultaFinalizadaError(
                "La consulta ya finalizó; no hay una pregunta pendiente para explicar."
            )

        texto = consulta.porque(hecho, regla)
        premisas: list[PremisaEstado] = []
        regla_id: Optional[str] = None
        regla_prioridad: Optional[int] = None
        diag_codigo: Optional[str] = None
        diag_nombre: Optional[str] = None

        if regla is not None:
            regla_id = regla["id"]
            regla_prioridad = int(regla["prioridad"])
            diag_codigo = regla["entonces"][1]
            diag_nombre = motor.DIAGNOSTICOS.get(diag_codigo, diag_codigo)
            for premisa in regla["si"]:
                h, op, esperado = premisa
                conocido = consulta.hechos.get(h)
                if h == hecho:
                    estado_premisa: Literal["falta", "conocido", "pendiente"] = "falta"
                    valor_actual = None
                elif conocido is not None:
                    estado_premisa = "conocido"
                    valor_actual = conocido.valor
                else:
                    estado_premisa = "pendiente"
                    valor_actual = None
                premisas.append(
                    PremisaEstado(
                        hecho=h,
                        operador=op,
                        esperado=esperado,
                        expresion=motor.cumple_txt(premisa),
                        estado=estado_premisa,
                        valor_actual=valor_actual,
                    )
                )

        return PorqueResponse(
            session_id=session.session_id,
            hecho=hecho,
            pregunta=motor.HECHOS[hecho]["pregunta"],
            regla_id=regla_id,
            regla_prioridad=regla_prioridad,
            diagnostico_objetivo_codigo=diag_codigo,
            diagnostico_objetivo_nombre=diag_nombre,
            premisas=premisas,
            explicacion_porque=texto,
        )


def eliminar_consulta(session_id: str) -> EliminarConsultaResponse:
    """Elimina una sesión existente de la memoria."""
    with _lock:
        if session_id not in _sessions:
            raise SesionNoEncontradaError(f"Sesión '{session_id}' no encontrada.")
        del _sessions[session_id]

    return EliminarConsultaResponse(
        session_id=session_id,
        eliminada=True,
        mensaje="Sesión eliminada correctamente.",
    )


def listar_casos() -> CasosResponse:
    """Lista los casos de demostración originales sin modificar sus archivos."""
    casos_raw = listar_casos_originales()
    casos = [
        CasoResumen(
            id=c["id"],
            rol=c["rol"],
            caso=c["caso"],
            total_hechos=len(c["hechos"]),
            hechos=c["hechos"],
        )
        for c in casos_raw
    ]
    return CasosResponse(total=len(casos), casos=casos)


def listar_reglas() -> ReglasResponse:
    """Lista todas las reglas de `bc.json` ordenadas por prioridad descendente."""
    motor = get_motor()
    bc = get_bc()
    reglas_ordenadas = sorted(bc["reglas"], key=lambda r: -r["prioridad"])

    reglas: list[ReglaCatalogo] = []
    for r in reglas_ordenadas:
        diag_codigo = r["entonces"][1]
        reglas.append(
            ReglaCatalogo(
                id=r["id"],
                prioridad=int(r["prioridad"]),
                cf=float(r["cf"]),
                cf_texto=motor.fc(r["cf"]),
                si=[
                    ReglaCondicion(
                        hecho=p[0],
                        operador=p[1],
                        valor=p[2],
                        expresion=motor.cumple_txt(p),
                    )
                    for p in r["si"]
                ],
                entonces_clave=r["entonces"][0],
                entonces_valor=diag_codigo,
                diagnostico_nombre=motor.DIAGNOSTICOS.get(diag_codigo, diag_codigo),
                diagnostico_texto=motor.diag_texto(diag_codigo),
                atencion=_atencion_diagnostico(diag_codigo),
                porque=r["porque"],
            )
        )

    return ReglasResponse(
        nombre_bc=bc["nombre"],
        umbral_cf=float(motor.UMBRAL),
        total=len(reglas),
        reglas=reglas,
    )


def limpiar_sesiones() -> None:
    """Limpia todas las sesiones activas en memoria (útil para pruebas)."""
    with _lock:
        _sessions.clear()
