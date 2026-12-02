import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  HelpCircle,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { PorqueModal } from "../components/PorqueModal";
import { useDiagnostico } from "../context/DiagnosticoContext";
import { ApiError, expertApi } from "../services/api";
import type { PorqueResponse } from "../types/expert";

const CERTEZA_PRESETS = [100, 85, 70, 50, 20];

function formatearMotoResumen(moto: {
  marca: string;
  modelo: string;
  cilindrada: string;
  anio: string;
  alimentacion: string;
}): string {
  const partes = [
    [moto.marca, moto.modelo].filter(Boolean).join(" "),
    moto.cilindrada,
    moto.anio,
    moto.alimentacion,
  ].filter(Boolean);
  return partes.join(" · ");
}

export function DiagnosticoPage() {
  const navigate = useNavigate();
  const {
    motoInfo,
    consulta,
    loading,
    hydrating,
    error,
    limpiarError,
    enviarRespuesta,
    reiniciarConsulta,
  } = useDiagnostico();

  const [valor, setValor] = useState<string>("");
  const [cfPercent, setCfPercent] = useState<number>(100);
  const [localError, setLocalError] = useState<string | null>(null);

  const [porqueOpen, setPorqueOpen] = useState(false);
  const [porqueLoading, setPorqueLoading] = useState(false);
  const [porqueError, setPorqueError] = useState<string | null>(null);
  const [porqueData, setPorqueData] = useState<PorqueResponse | null>(null);

  const pregunta = consulta?.pregunta_actual ?? null;

  useEffect(() => {
    if (!hydrating && consulta?.estado === "finalizada") {
      navigate("/resultados", { replace: true });
    }
  }, [consulta?.estado, hydrating, navigate]);

  useEffect(() => {
    setLocalError(null);
    limpiarError();
    if (!pregunta) {
      setValor("");
      setCfPercent(100);
      return;
    }

    if (pregunta.sugerencia_caso) {
      setValor(String(pregunta.sugerencia_caso.valor));
      setCfPercent(pregunta.sugerencia_caso.cf_porcentaje);
    } else {
      setValor("");
      setCfPercent(100);
    }
  }, [pregunta?.hecho, consulta?.session_id, limpiarError]);

  async function handleResponder(e: FormEvent) {
    e.preventDefault();
    if (!consulta || !pregunta) return;
    setLocalError(null);

    const limpio = valor.trim();
    if (!limpio) {
      setLocalError(
        pregunta.tipo === "numerico"
          ? "Ingresa un valor numérico antes de continuar."
          : "Selecciona una opción para continuar."
      );
      return;
    }

    let valorEnviar: string | number = limpio;
    if (pregunta.tipo === "numerico") {
      const parsed = Number(limpio.replace(",", "."));
      if (!Number.isFinite(parsed) || parsed < 0) {
        setLocalError("Ingresa un número válido mayor o igual a 0.");
        return;
      }
      valorEnviar = parsed;
    }

    const cfDecimal = Math.round(cfPercent) / 100;
    const actualizado = await enviarRespuesta({
      hecho: pregunta.hecho,
      valor: valorEnviar,
      cf: cfDecimal,
    });

    if (actualizado?.estado === "finalizada") {
      navigate("/resultados");
    }
  }

  async function handleAbrirPorque() {
    if (!consulta) return;
    setPorqueOpen(true);
    setPorqueLoading(true);
    setPorqueError(null);
    setPorqueData(null);
    try {
      const data = await expertApi.obtenerPorque(consulta.session_id);
      setPorqueData(data);
    } catch (err) {
      setPorqueError(
        err instanceof ApiError
          ? err.detail
          : "No se pudo obtener la explicación del motor."
      );
    } finally {
      setPorqueLoading(false);
    }
  }

  async function handleReiniciar() {
    await reiniciarConsulta();
    navigate("/moto");
  }

  if (hydrating) {
    return (
      <div className="flex items-center justify-center gap-3 py-20 text-slateblue">
        <Loader2 className="h-5 w-5 animate-spin text-accent" />
        <span>Recuperando sesión de diagnóstico...</span>
      </div>
    );
  }

  if (!consulta || !pregunta) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-line bg-surface p-8 text-center space-y-4">
        <ClipboardList className="h-10 w-10 text-accent mx-auto" />
        <h1 className="text-xl font-bold text-warm">
          No hay una consulta activa
        </h1>
        <p className="text-sm text-slateblue">
          Inicia un nuevo diagnóstico desde los datos de tu motocicleta o prueba
          uno de los casos de demostración del catálogo.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/moto"
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-petrol hover:bg-accent-hover"
          >
            <span>Iniciar diagnóstico</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/catalogo"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-petrol-secondary px-4 py-2.5 text-sm font-medium text-warm hover:border-accent/60"
          >
            <BookOpen className="h-4 w-4 text-accent" />
            <span>Ver casos de demostración</span>
          </Link>
        </div>
      </div>
    );
  }

  const numeroPregunta = String(consulta.historial.length + 1).padStart(2, "0");
  const cfDecimal = cfPercent / 100;
  const bajoUmbral = cfDecimal <= consulta.umbral_cf;

  return (
    <div className="space-y-6">
      {/* Cabecera de pantalla fiel al mockup */}
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-warm">
          Vamos a entender qué sucede.
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slateblue">
          <span>{formatearMotoResumen(motoInfo)}</span>
          {consulta.caso_id && (
            <span className="rounded-md border border-accent/40 bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-accent">
              Caso precargado: {consulta.caso_id}
            </span>
          )}
          <span className="rounded-md border border-line bg-petrol-secondary px-2 py-0.5 font-mono text-[11px] text-slateblue">
            Sesión {consulta.session_id.slice(0, 8)}
          </span>
        </div>
      </div>

      {(error || localError) && (
        <div className="flex items-start gap-3 rounded-xl border border-accent bg-surface p-4 text-sm text-warm">
          <AlertCircle className="h-5 w-5 text-accent shrink-0 mt-0.5" />
          <span>{localError || error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Columna principal de pregunta */}
        <form
          onSubmit={handleResponder}
          className="lg:col-span-8 rounded-xl border border-line bg-surface p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
              PREGUNTA {numeroPregunta}
            </span>
            <div className="flex items-center gap-2 text-xs">
              <span className="rounded-md border border-line bg-petrol-secondary px-2.5 py-0.5 text-slateblue">
                {pregunta.tipo === "numerico"
                  ? "Valor numérico"
                  : "Selección única"}
              </span>
              {pregunta.regla_id && (
                <span className="rounded-md border border-line bg-petrol px-2.5 py-0.5 font-mono text-slateblue">
                  Regla {pregunta.regla_id}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl sm:text-2xl font-bold text-warm leading-snug">
              {pregunta.pregunta}
            </h2>
            <p className="text-sm text-slateblue">
              Piensa en lo que observaste cuando apareció la falla.
            </p>
          </div>

          {/* Sugerencia de caso precargado si existe */}
          {pregunta.sugerencia_caso && (
            <div className="rounded-lg border border-accent/40 bg-petrol-secondary/80 p-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Sugerencia del caso precargado</span>
                </span>
                <span className="font-mono text-xs text-warm">
                  Valor: {String(pregunta.sugerencia_caso.valor)} · Certeza{" "}
                  {pregunta.sugerencia_caso.cf_porcentaje}%
                </span>
              </div>
              {pregunta.sugerencia_caso.origen && (
                <p className="text-xs text-slateblue leading-relaxed">
                  {pregunta.sugerencia_caso.origen}
                </p>
              )}
              <p className="text-[11px] text-slateblue/80">
                Puedes conservar este valor o modificarlo en vivo antes de
                responder sin alterar el caso original.
              </p>
            </div>
          )}

          {/* Control dinámico: opciones categóricas o numérico */}
          {pregunta.tipo === "opciones" ? (
            <fieldset className="space-y-2.5">
              <legend className="sr-only">{pregunta.pregunta}</legend>
              {pregunta.opciones.map((op) => {
                const selected = valor === op.valor;
                return (
                  <label
                    key={op.valor}
                    className={`flex items-center gap-3.5 rounded-lg border px-4 py-3.5 cursor-pointer transition-colors ${
                      selected
                        ? "border-accent bg-petrol"
                        : "border-line bg-petrol/50 hover:border-slateblue/70"
                    }`}
                  >
                    <input
                      type="radio"
                      name={pregunta.hecho}
                      value={op.valor}
                      checked={selected}
                      onChange={() => {
                        setValor(op.valor);
                        setLocalError(null);
                      }}
                      className="h-4 w-4 accent-accent shrink-0"
                    />
                    <span className="text-sm sm:text-base font-medium text-warm">
                      {op.etiqueta}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          ) : (
            <div className="space-y-2">
              <label
                htmlFor="input-numerico"
                className="block text-xs font-semibold uppercase tracking-wider text-slateblue"
              >
                Ingresa el valor numérico ({pregunta.corto})
              </label>
              <input
                id="input-numerico"
                type="number"
                min={0}
                step="any"
                value={valor}
                onChange={(e) => {
                  setValor(e.target.value);
                  setLocalError(null);
                }}
                placeholder="Ej. 2100"
                className="w-full sm:max-w-xs rounded-lg border border-line bg-petrol px-4 py-3 text-base font-mono text-warm placeholder:text-slateblue/60 focus:border-accent focus:outline-none"
              />
            </div>
          )}

          {/* Ajuste de factor de certeza (0.0 a 1.0) */}
          <div className="rounded-lg border border-line bg-petrol p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="slider-certeza"
                className="text-sm font-medium text-warm"
              >
                ¿Qué tan seguro estás de tu respuesta?
              </label>
              <span className="rounded-md border border-line bg-petrol-secondary px-2.5 py-1 font-mono text-xs font-semibold text-accent">
                {cfPercent}% · FC {cfDecimal.toFixed(2).replace(".", ",")}
              </span>
            </div>

            <input
              id="slider-certeza"
              type="range"
              min={0}
              max={100}
              step={1}
              value={cfPercent}
              onChange={(e) => setCfPercent(Number(e.target.value))}
              className="w-full cursor-pointer"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {CERTEZA_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCfPercent(preset)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      cfPercent === preset
                        ? "border-accent bg-accent/15 text-accent"
                        : "border-line bg-surface text-slateblue hover:text-warm"
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slateblue">
                Umbral del motor: &gt; {consulta.umbral_cf.toFixed(2).replace(".", ",")}
              </span>
            </div>

            {bajoUmbral && (
              <div className="flex items-start gap-2 rounded-md border border-accent/50 bg-surface px-3 py-2 text-xs text-warm">
                <AlertTriangle className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                <span>
                  Con certeza igual o menor a{" "}
                  {consulta.umbral_cf.toFixed(2).replace(".", ",")}, el motor
                  descartará las reglas que dependan de este dato.
                </span>
              </div>
            )}
          </div>

          {/* Aviso de seguridad fiel al mockup */}
          <div className="flex items-center gap-2 text-xs text-slateblue">
            <ShieldAlert className="h-4 w-4 text-accent shrink-0" />
            <span>
              No enciendas el motor para responder si hay riesgo. Usa lo que ya
              observaste.
            </span>
          </div>

          {/* Botones de acción */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 border-t border-line pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAbrirPorque}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-petrol-secondary px-3.5 py-2.5 text-sm font-medium text-warm hover:border-accent/70 transition-colors"
              >
                <HelpCircle className="h-4 w-4 text-accent" />
                <span>¿Por qué me preguntas esto?</span>
              </button>

              <button
                type="button"
                onClick={handleReiniciar}
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-petrol px-3 py-2.5 text-xs font-medium text-slateblue hover:text-warm transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reiniciar</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={loading || !valor.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-petrol hover:bg-accent-hover disabled:opacity-50 transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Evaluando...</span>
                </>
              ) : (
                <>
                  <span>Responder y continuar</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>

        {/* Barra lateral derecha fiel al mockup */}
        <aside className="lg:col-span-4 space-y-4">
          <section className="rounded-xl border border-line bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.15em] text-slateblue">
                LO QUE YA NOS CONTASTE
              </h3>
              <span className="rounded bg-petrol-secondary px-2 py-0.5 font-mono text-xs text-warm">
                {consulta.historial.length}
              </span>
            </div>

            {consulta.historial.length === 0 ? (
              <p className="text-sm text-slateblue">
                Aún no has respondido preguntas. Comienza seleccionando el
                síntoma principal.
              </p>
            ) : (
              <ol className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {consulta.historial.map((item, idx) => (
                  <li
                    key={`${item.hecho}-${idx}`}
                    className="rounded-lg border border-line bg-petrol p-3 space-y-1"
                  >
                    <p className="text-xs text-slateblue leading-snug">
                      {item.pregunta}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-warm">
                        <CheckCircle2 className="h-3.5 w-3.5 text-accent shrink-0" />
                        <span>{item.valor_etiqueta}</span>
                      </span>
                      <span className="font-mono text-xs text-slateblue shrink-0">
                        {item.cf_porcentaje}%
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="rounded-xl border border-line bg-surface p-5 space-y-3">
            <h3 className="text-sm font-semibold text-warm">
              ¿Por qué te preguntamos esto?
            </h3>
            <p className="text-xs text-slateblue leading-relaxed">
              El motor usa encadenamiento hacia adelante con el síntoma
              principal y encadenamiento hacia atrás por prioridad para pedir
              solo los datos necesarios.
            </p>
            <button
              type="button"
              onClick={handleAbrirPorque}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-petrol-secondary px-3 py-2 text-xs font-medium text-warm hover:border-accent/70 transition-colors"
            >
              <HelpCircle className="h-3.5 w-3.5 text-accent" />
              <span>Ver explicación de esta pregunta</span>
            </button>
          </section>
        </aside>
      </div>

      <PorqueModal
        open={porqueOpen}
        loading={porqueLoading}
        error={porqueError}
        data={porqueData}
        onClose={() => setPorqueOpen(false)}
      />
    </div>
  );
}
