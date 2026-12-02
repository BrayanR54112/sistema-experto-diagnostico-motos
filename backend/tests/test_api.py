"""Pruebas de integración de la API FastAPI del sistema experto."""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

import anyio

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402
from app.services import consulta_service  # noqa: E402
from app.services.motor_loader import get_bc, get_motor  # noqa: E402

try:
    import httpx as _httpx  # noqa: F401
    from fastapi.testclient import TestClient

    def _crear_cliente() -> Any:
        return TestClient(app)

except ImportError:

    class _SimpleResponse:
        def __init__(self, status_code: int, headers: dict[str, str], body: bytes) -> None:
            self.status_code = status_code
            self.headers = headers
            self._body = body

        def json(self) -> Any:
            return json.loads(self._body.decode("utf-8"))

    class _AsgiClient:
        """Cliente ASGI ligero (fallback sin httpx) que ejecuta el app FastAPI real."""

        def __init__(self, asgi_app: Any) -> None:
            self._app = asgi_app

        def request(
            self,
            method: str,
            url: str,
            json_body: Any = None,
            headers: dict[str, str] | None = None,
        ) -> _SimpleResponse:
            partes = urlsplit(url)
            req_headers: list[tuple[bytes, bytes]] = []
            body_bytes = b""
            if json_body is not None:
                body_bytes = json.dumps(json_body).encode("utf-8")
                req_headers.append((b"content-type", b"application/json"))
                req_headers.append((b"content-length", str(len(body_bytes)).encode("ascii")))
            for k, v in (headers or {}).items():
                req_headers.append((k.lower().encode("latin-1"), v.encode("latin-1")))

            scope = {
                "type": "http",
                "asgi": {"version": "3.0"},
                "http_version": "1.1",
                "method": method.upper(),
                "scheme": "http",
                "path": partes.path,
                "raw_path": partes.path.encode("utf-8"),
                "query_string": partes.query.encode("utf-8"),
                "headers": req_headers,
                "client": ("127.0.0.1", 50000),
                "server": ("testserver", 80),
            }

            async def _run() -> _SimpleResponse:
                sent_body = False
                status_code = 500
                resp_headers: dict[str, str] = {}
                chunks: list[bytes] = []

                async def receive() -> dict[str, Any]:
                    nonlocal sent_body
                    if not sent_body:
                        sent_body = True
                        return {"type": "http.request", "body": body_bytes, "more_body": False}
                    return {"type": "http.disconnect"}

                async def send(message: dict[str, Any]) -> None:
                    nonlocal status_code
                    if message["type"] == "http.response.start":
                        status_code = message["status"]
                        for hk, hv in message.get("headers", []):
                            resp_headers[hk.decode("latin-1").lower()] = hv.decode("latin-1")
                    elif message["type"] == "http.response.body":
                        chunks.append(message.get("body", b""))

                await self._app(scope, receive, send)
                return _SimpleResponse(status_code, resp_headers, b"".join(chunks))

            return anyio.run(_run)

        def get(self, url: str, headers: dict[str, str] | None = None) -> _SimpleResponse:
            return self.request("GET", url, headers=headers)

        def post(
            self,
            url: str,
            json: Any = None,
            headers: dict[str, str] | None = None,
        ) -> _SimpleResponse:
            return self.request("POST", url, json_body=json, headers=headers)

        def delete(self, url: str, headers: dict[str, str] | None = None) -> _SimpleResponse:
            return self.request("DELETE", url, headers=headers)

    def _crear_cliente() -> Any:
        return _AsgiClient(app)


class TestSistemaExpertoAPI(unittest.TestCase):
    def setUp(self) -> None:
        consulta_service.limpiar_sesiones()
        self.client = _crear_cliente()
        self.motor = get_motor()
        self.bc = get_bc()
        self.casos_originales = self.motor.cargar_casos()

    def tearDown(self) -> None:
        consulta_service.limpiar_sesiones()

    def _ejecutar_caso_por_api(
        self,
        caso_id: str,
        cambios: dict[str, tuple[Any, float]] | None = None,
        verificar_porque: bool = False,
    ) -> tuple[str, dict[str, Any]]:
        r_crear = self.client.post("/api/consultas", json={"caso_id": caso_id})
        self.assertEqual(r_crear.status_code, 201)
        estado = r_crear.json()
        session_id = estado["session_id"]

        while estado["estado"] == "en_curso":
            self.assertIsNone(estado["resultado"])
            preg = estado["pregunta_actual"]
            self.assertIsNotNone(preg)
            self.assertIsNotNone(preg["sugerencia_caso"])

            if verificar_porque:
                r_pq = self.client.get(f"/api/consultas/{session_id}/porque")
                self.assertEqual(r_pq.status_code, 200)
                pq = r_pq.json()
                self.assertEqual(pq["hecho"], preg["hecho"])
                self.assertIn("EL PORQUÉ DE ESTA PREGUNTA", pq["explicacion_porque"])

            hecho = preg["hecho"]
            if cambios and hecho in cambios:
                valor, cf = cambios[hecho]
            else:
                valor = preg["sugerencia_caso"]["valor"]
                cf = preg["sugerencia_caso"]["cf"]

            r_resp = self.client.post(
                f"/api/consultas/{session_id}/responder",
                json={"hecho": hecho, "valor": valor, "cf": cf},
            )
            self.assertEqual(r_resp.status_code, 200)
            estado = r_resp.json()

        return session_id, estado

    def test_root_health_y_cors_vercel(self) -> None:
        r_root = self.client.get("/", headers={"Origin": "https://mi-moto-app.vercel.app"})
        self.assertEqual(r_root.status_code, 200)
        self.assertEqual(r_root.json()["status"], "ok")
        self.assertEqual(
            r_root.headers.get("access-control-allow-origin"),
            "https://mi-moto-app.vercel.app",
        )

        r_health = self.client.get("/health")
        self.assertEqual(r_health.status_code, 200)
        self.assertEqual(r_health.json(), {"status": "ok"})

    def test_no_importa_tkinter(self) -> None:
        self.assertNotIn("tkinter", sys.modules)

    def test_catalogo_casos_y_reglas(self) -> None:
        r_casos = self.client.get("/api/casos")
        self.assertEqual(r_casos.status_code, 200)
        data_casos = r_casos.json()
        self.assertEqual(data_casos["total"], 3)
        self.assertEqual(
            [c["id"] for c in data_casos["casos"]],
            ["caso_01_concluye", "caso_02_no_concluye", "caso_03_conflicto"],
        )

        r_reglas = self.client.get("/api/reglas")
        self.assertEqual(r_reglas.status_code, 200)
        data_reglas = r_reglas.json()
        self.assertEqual(data_reglas["total"], 12)
        self.assertEqual(data_reglas["umbral_cf"], self.motor.UMBRAL)
        prioridades = [r["prioridad"] for r in data_reglas["reglas"]]
        self.assertEqual(prioridades, sorted(prioridades, reverse=True))
        self.assertEqual(data_reglas["reglas"][0]["id"], "r01")
        self.assertEqual(data_reglas["reglas"][-1]["id"], "r12")

    def test_caso_01_concluye_coincide_con_motor(self) -> None:
        _, estado = self._ejecutar_caso_por_api("caso_01_concluye", verificar_porque=True)
        motor_c = self.motor.correr_caso_auto(self.bc, self.casos_originales[0])
        motor_res = motor_c.resultado()

        self.assertEqual(estado["estado"], "finalizada")
        self.assertIsNone(estado["pregunta_actual"])
        res = estado["resultado"]
        self.assertEqual(res["tipo"], "concluye")
        self.assertEqual(res["tipo"], motor_res["tipo"])
        self.assertEqual(res["diagnostico_principal"]["regla_id"], "r03")
        self.assertEqual(res["diagnostico_principal"]["codigo"], "bujia_ahogada_casa")
        self.assertEqual(res["diagnostico_principal"]["prioridad"], 85)
        self.assertAlmostEqual(res["diagnostico_principal"]["cf"], 0.595, places=9)
        self.assertEqual(res["explicacion_como"], motor_c.como())
        self.assertEqual(
            [h["hecho"] for h in estado["historial"]],
            [h for h, *_ in motor_c.historial],
        )

    def test_caso_02_no_concluye_y_modificacion_en_vivo_sin_alterar_original(self) -> None:
        _, estado = self._ejecutar_caso_por_api("caso_02_no_concluye")
        motor_c = self.motor.correr_caso_auto(self.bc, self.casos_originales[1])

        res = estado["resultado"]
        self.assertEqual(res["tipo"], "sin_conclusion")
        self.assertIsNone(res["diagnostico_principal"])
        self.assertEqual(res["candidatas"], [])
        self.assertEqual(len(res["descartadas"]), 2)
        self.assertEqual(res["explicacion_como"], motor_c.como())

        # Variación en vivo: km_sin_cambiar_filtro -> 6000 concluye r06
        _, estado_mod = self._ejecutar_caso_por_api(
            "caso_02_no_concluye",
            cambios={"km_sin_cambiar_filtro": (6000, 1.0)},
        )
        motor_c_mod = self.motor.correr_caso_auto(
            self.bc,
            self.casos_originales[1],
            {"km_sin_cambiar_filtro": (6000, 1.0)},
        )
        self.assertEqual(estado_mod["resultado"]["tipo"], "concluye")
        self.assertEqual(estado_mod["resultado"]["diagnostico_principal"]["regla_id"], "r06")
        self.assertEqual(estado_mod["resultado"]["explicacion_como"], motor_c_mod.como())

        # Verificar que el caso original sigue intacto (2100 km)
        casos = self.client.get("/api/casos").json()["casos"]
        caso_2 = next(c for c in casos if c["id"] == "caso_02_no_concluye")
        self.assertEqual(caso_2["hechos"]["km_sin_cambiar_filtro"]["valor"], 2100)

    def test_caso_03_conflicto_y_modificacion_en_vivo(self) -> None:
        _, estado = self._ejecutar_caso_por_api("caso_03_conflicto")
        motor_c = self.motor.correr_caso_auto(self.bc, self.casos_originales[2])

        res = estado["resultado"]
        self.assertEqual(res["tipo"], "conflicto")
        self.assertEqual([r["id"] for r in res["candidatas"]], ["r02", "r03"])
        self.assertEqual(res["diagnostico_principal"]["regla_id"], "r02")
        self.assertAlmostEqual(res["diagnostico_principal"]["cf"], 0.765, places=9)
        self.assertEqual(res["explicacion_como"], motor_c.como())

        # Variación en vivo: luces -> alta elimina el conflicto y concluye r03
        _, estado_mod = self._ejecutar_caso_por_api(
            "caso_03_conflicto",
            cambios={"intensidad_luces_tablero": ("alta", 1.0)},
        )
        motor_c_mod = self.motor.correr_caso_auto(
            self.bc,
            self.casos_originales[2],
            {"intensidad_luces_tablero": ("alta", 1.0)},
        )
        self.assertEqual(estado_mod["resultado"]["tipo"], "concluye")
        self.assertEqual(estado_mod["resultado"]["diagnostico_principal"]["regla_id"], "r03")
        self.assertEqual(estado_mod["resultado"]["explicacion_como"], motor_c_mod.como())

    def test_aislamiento_entre_sesiones_y_eliminacion(self) -> None:
        s1 = self.client.post("/api/consultas").json()["session_id"]
        s2 = self.client.post("/api/consultas").json()["session_id"]
        self.assertNotEqual(s1, s2)

        # Paso 1 intercalado
        e1 = self.client.post(
            f"/api/consultas/{s1}/responder",
            json={"hecho": "sintoma_principal", "valor": "se_recalienta", "cf": 1.0},
        ).json()
        e2 = self.client.post(
            f"/api/consultas/{s2}/responder",
            json={"hecho": "sintoma_principal", "valor": "ruidos_raros", "cf": 1.0},
        ).json()

        self.assertEqual(e1["pregunta_actual"]["hecho"], "nivel_aceite")
        self.assertEqual(e2["pregunta_actual"]["hecho"], "ubicacion_ruido")

        # Verificar estado persistido de ambas sesiones por separado
        self.assertEqual(
            self.client.get(f"/api/consultas/{s1}").json()["pregunta_actual"]["hecho"],
            "nivel_aceite",
        )
        self.assertEqual(
            self.client.get(f"/api/consultas/{s2}").json()["pregunta_actual"]["hecho"],
            "ubicacion_ruido",
        )

        # Concluir s1 (r04) y s2 (r05)
        e1 = self.client.post(
            f"/api/consultas/{s1}/responder",
            json={"hecho": "nivel_aceite", "valor": "bajo", "cf": 1.0},
        ).json()
        e2 = self.client.post(
            f"/api/consultas/{s2}/responder",
            json={"hecho": "ubicacion_ruido", "valor": "cadena_trasera", "cf": 1.0},
        ).json()

        self.assertEqual(e1["resultado"]["diagnostico_principal"]["regla_id"], "r04")
        self.assertEqual(e2["resultado"]["diagnostico_principal"]["regla_id"], "r05")

        # Eliminar s1 no afecta a s2
        r_del = self.client.delete(f"/api/consultas/{s1}")
        self.assertEqual(r_del.status_code, 200)
        self.assertTrue(r_del.json()["eliminada"])
        self.assertEqual(self.client.get(f"/api/consultas/{s1}").status_code, 404)
        self.assertEqual(self.client.get(f"/api/consultas/{s2}").status_code, 200)

    def test_validaciones_errores_y_consulta_finalizada(self) -> None:
        # Caso inexistente -> 404
        self.assertEqual(
            self.client.post("/api/consultas", json={"caso_id": "inexistente"}).status_code,
            404,
        )

        # Sesión inexistente -> 404
        self.assertEqual(self.client.get("/api/consultas/no-existe").status_code, 404)
        self.assertEqual(self.client.get("/api/consultas/no-existe/porque").status_code, 404)
        self.assertEqual(self.client.delete("/api/consultas/no-existe").status_code, 404)
        self.assertEqual(
            self.client.post(
                "/api/consultas/no-existe/responder",
                json={"hecho": "sintoma_principal", "valor": "no_enciende", "cf": 1.0},
            ).status_code,
            404,
        )

        # Sesión manual
        sid = self.client.post("/api/consultas").json()["session_id"]

        # Hecho distinto al pendiente -> 400
        self.assertEqual(
            self.client.post(
                f"/api/consultas/{sid}/responder",
                json={"hecho": "nivel_aceite", "valor": "bajo", "cf": 1.0},
            ).status_code,
            400,
        )

        # Opción categórica inválida -> 400
        self.assertEqual(
            self.client.post(
                f"/api/consultas/{sid}/responder",
                json={"hecho": "sintoma_principal", "valor": "opcion_falsa", "cf": 1.0},
            ).status_code,
            400,
        )

        # CF fuera de rango -> 422
        self.assertEqual(
            self.client.post(
                f"/api/consultas/{sid}/responder",
                json={"hecho": "sintoma_principal", "valor": "pierde_fuerza", "cf": 1.5},
            ).status_code,
            422,
        )
        self.assertEqual(
            self.client.post(
                f"/api/consultas/{sid}/responder",
                json={"hecho": "sintoma_principal", "valor": "pierde_fuerza", "cf": -0.1},
            ).status_code,
            422,
        )

        # Valor booleano rechazado -> 422
        self.assertEqual(
            self.client.post(
                f"/api/consultas/{sid}/responder",
                json={"hecho": "sintoma_principal", "valor": True, "cf": 1.0},
            ).status_code,
            422,
        )

        # Avanzar hasta pregunta numérica (km_sin_cambiar_filtro)
        self.assertEqual(
            self.client.post(
                f"/api/consultas/{sid}/responder",
                json={"hecho": "sintoma_principal", "valor": "pierde_fuerza", "cf": 1.0},
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.post(
                f"/api/consultas/{sid}/responder",
                json={"hecho": "humo_negro_escape", "valor": "si", "cf": 1.0},
            ).status_code,
            200,
        )

        # Numérico inválido (texto no numérico y negativo) -> 400
        self.assertEqual(
            self.client.post(
                f"/api/consultas/{sid}/responder",
                json={"hecho": "km_sin_cambiar_filtro", "valor": "muchos", "cf": 1.0},
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.post(
                f"/api/consultas/{sid}/responder",
                json={"hecho": "km_sin_cambiar_filtro", "valor": -100, "cf": 1.0},
            ).status_code,
            400,
        )

        # Coma decimal válida -> acepta y pasa a ubicacion_ruido
        r_num = self.client.post(
            f"/api/consultas/{sid}/responder",
            json={"hecho": "km_sin_cambiar_filtro", "valor": "6000,5", "cf": 1.0},
        )
        self.assertEqual(r_num.status_code, 200)
        self.assertEqual(r_num.json()["pregunta_actual"]["hecho"], "ubicacion_ruido")

        # Finalizar consulta
        r_fin = self.client.post(
            f"/api/consultas/{sid}/responder",
            json={"hecho": "ubicacion_ruido", "valor": "ninguno", "cf": 1.0},
        )
        self.assertEqual(r_fin.status_code, 200)
        self.assertEqual(r_fin.json()["estado"], "finalizada")
        self.assertEqual(r_fin.json()["resultado"]["diagnostico_principal"]["regla_id"], "r06")

        # Intentar responder o pedir 'por qué' en consulta finalizada -> 409 Conflict
        self.assertEqual(
            self.client.post(
                f"/api/consultas/{sid}/responder",
                json={"hecho": "ubicacion_ruido", "valor": "ninguno", "cf": 1.0},
            ).status_code,
            409,
        )
        self.assertEqual(self.client.get(f"/api/consultas/{sid}/porque").status_code, 409)


if __name__ == "__main__":
    unittest.main()
