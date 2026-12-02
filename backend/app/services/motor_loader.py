"""Cargador seguro del motor de inferencia original mediante importlib.

Importa `Proyecto1_Sustentacion/correr.py` desde su ubicación original sin
duplicar su lógica, sin modificar sus archivos y sin importar Tkinter.
"""

from __future__ import annotations

import copy
import glob
import importlib.util
import os
import sys
from functools import lru_cache
from pathlib import Path
from types import ModuleType
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[3]
MOTOR_DIR = PROJECT_ROOT / "Proyecto1_Sustentacion"
MOTOR_PATH = MOTOR_DIR / "correr.py"
_MODULE_NAME = "sistema_experto_correr"


@lru_cache(maxsize=1)
def get_motor() -> ModuleType:
    """Carga y devuelve el módulo original `correr.py` como singleton."""
    if not MOTOR_PATH.is_file():
        raise FileNotFoundError(
            f"No se encontró el motor original en la ruta esperada: {MOTOR_PATH}"
        )

    if _MODULE_NAME in sys.modules:
        return sys.modules[_MODULE_NAME]

    spec = importlib.util.spec_from_file_location(_MODULE_NAME, str(MOTOR_PATH))
    if spec is None or spec.loader is None:
        raise ImportError(f"No se pudo crear la especificación de carga para {MOTOR_PATH}")

    module = importlib.util.module_from_spec(spec)
    sys.modules[_MODULE_NAME] = module
    spec.loader.exec_module(module)
    return module


@lru_cache(maxsize=1)
def get_bc() -> dict[str, Any]:
    """Carga la base de conocimiento `bc.json` desde su ubicación original."""
    motor = get_motor()
    return motor.cargar_bc()


@lru_cache(maxsize=1)
def _cargar_casos_con_id() -> tuple[dict[str, Any], ...]:
    """Carga los casos de demostración originales asociando un ID determinista."""
    motor = get_motor()
    rutas = sorted(glob.glob(os.path.join(motor.AQUI, "casos", "*.json")))
    casos = motor.cargar_casos()

    resultado: list[dict[str, Any]] = []
    for ruta, caso in zip(rutas, casos):
        resultado.append(
            {
                "id": Path(ruta).stem,
                "rol": caso["rol"],
                "caso": caso["caso"],
                "hechos": caso["hechos"],
            }
        )
    return tuple(resultado)


def listar_casos_originales() -> list[dict[str, Any]]:
    """Devuelve copias seguras de los casos originales en orden determinista."""
    return [copy.deepcopy(c) for c in _cargar_casos_con_id()]


def obtener_caso_por_id(caso_id: str) -> dict[str, Any] | None:
    """Busca un caso por su `id` (nombre de archivo sin .json) o por su `rol`."""
    clave = caso_id.strip()
    for caso in _cargar_casos_con_id():
        if caso["id"] == clave or caso["rol"] == clave:
            return copy.deepcopy(caso)
    return None
