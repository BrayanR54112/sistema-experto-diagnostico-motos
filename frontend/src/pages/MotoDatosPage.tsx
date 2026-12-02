import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Info,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { useDiagnostico } from "../context/DiagnosticoContext";
import { ApiError, expertApi } from "../services/api";
import type { CasoResumen } from "../types/expert";

const ROL_LABEL: Record<string, string> = {
  concluye: "Concluye",
  no_concluye: "Sin conclusión",
  conflicto: "Conflicto",
};

export function MotoDatosPage() {
  const navigate = useNavigate();
  const { motoInfo, setMotoInfo, iniciarConsulta, loading, error, limpiarError } =
    useDiagnostico();

  const [marca, setMarca] = useState(motoInfo.marca);
  const [modelo, setModelo] = useState(motoInfo.modelo);
  const [cilindrada, setCilindrada] = useState(motoInfo.cilindrada);
  const [anio, setAnio] = useState(motoInfo.anio);

  const [casos, setCasos] = useState<CasoResumen[]>([]);
  const [casosLoading, setCasosLoading] = useState(true);
  const [casosError, setCasosError] = useState<string | null>(null);
  const [casoSeleccionado, setCasoSeleccionado] = useState<string>("");

  useEffect(() => {
    limpiarError();
    let active = true;
    expertApi
      .getCasos()
      .then((res) => {
        if (active) setCasos(res.casos);
      })
      .catch((err) => {
        if (active) {
          setCasosError(
            err instanceof ApiError
              ? err.detail
              : "No se pudieron cargar los casos de demostración."
          );
        }
      })
      .finally(() => {
        if (active) setCasosLoading(false);
      });

    return () => {
      active = false;
    };
  }, [limpiarError]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMotoInfo({
      marca: marca.trim(),
      modelo: modelo.trim(),
      cilindrada: cilindrada.trim(),
      anio: anio.trim(),
      alimentacion: "Carburador",
    });

    const nueva = await iniciarConsulta(casoSeleccionado || null);
    if (nueva) {
      navigate("/diagnostico");
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-warm">
          Primero, conozcamos tu moto.
        </h1>
        <p className="text-sm sm:text-base text-slateblue">
          Estos datos son únicamente informativos para contextualizar el resumen
          final y no modifican las reglas del motor de inferencia.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-accent bg-surface p-4 text-sm text-warm">
          <AlertCircle className="h-5 w-5 text-accent shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Formulario principal */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 rounded-xl border border-line bg-surface p-6 space-y-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="moto-marca"
                className="block text-xs font-medium uppercase tracking-wider text-slateblue"
              >
                Marca
              </label>
              <input
                id="moto-marca"
                type="text"
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
                placeholder="Ej. Honda, Yamaha, AKT"
                className="w-full rounded-lg border border-line bg-petrol px-3.5 py-2.5 text-sm text-warm placeholder:text-slateblue/60 focus:border-accent focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="moto-modelo"
                className="block text-xs font-medium uppercase tracking-wider text-slateblue"
              >
                Modelo
              </label>
              <input
                id="moto-modelo"
                type="text"
                value={modelo}
                onChange={(e) => setModelo(e.target.value)}
                placeholder="Ej. CG 125, NKD 125, Boxer"
                className="w-full rounded-lg border border-line bg-petrol px-3.5 py-2.5 text-sm text-warm placeholder:text-slateblue/60 focus:border-accent focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="moto-cilindrada"
                className="block text-xs font-medium uppercase tracking-wider text-slateblue"
              >
                Cilindrada
              </label>
              <input
                id="moto-cilindrada"
                type="text"
                value={cilindrada}
                onChange={(e) => setCilindrada(e.target.value)}
                placeholder="Ej. 125 cc"
                className="w-full rounded-lg border border-line bg-petrol px-3.5 py-2.5 text-sm text-warm placeholder:text-slateblue/60 focus:border-accent focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="moto-anio"
                className="block text-xs font-medium uppercase tracking-wider text-slateblue"
              >
                Año (opcional)
              </label>
              <input
                id="moto-anio"
                type="text"
                inputMode="numeric"
                value={anio}
                onChange={(e) => setAnio(e.target.value)}
                placeholder="Ej. 2018"
                className="w-full rounded-lg border border-line bg-petrol px-3.5 py-2.5 text-sm text-warm placeholder:text-slateblue/60 focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          {/* Sistema de alimentación fijo: Carburador */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-line bg-petrol-secondary px-4 py-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-accent shrink-0" />
              <span className="text-sm font-semibold text-warm">
                Sistema de alimentación: Carburador
              </span>
            </div>
            <span className="text-xs text-slateblue">
              Valor fijo · Motor a gasolina
            </span>
          </div>

          {/* Selector de modo de consulta (manual o caso precargado real del backend) */}
          <div className="space-y-3 border-t border-line pt-5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-slateblue flex items-center gap-1.5">
                <FlaskConical className="h-4 w-4 text-accent" />
                <span>Modo de inicio de la consulta</span>
              </label>
              <span className="text-xs text-slateblue">
                Las preguntas vienen dinámicamente del motor
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <label
                className={`flex items-start gap-3 rounded-lg border p-3.5 cursor-pointer transition-colors ${
                  casoSeleccionado === ""
                    ? "border-accent bg-petrol"
                    : "border-line bg-petrol/50 hover:border-slateblue/60"
                }`}
              >
                <input
                  type="radio"
                  name="modo_consulta"
                  value=""
                  checked={casoSeleccionado === ""}
                  onChange={() => setCasoSeleccionado("")}
                  className="mt-1 accent-accent"
                />
                <div className="space-y-0.5">
                  <span className="text-sm font-semibold text-warm block">
                    Consulta manual (usuario responde desde cero)
                  </span>
                  <span className="text-xs text-slateblue">
                    Responde cada pregunta según las señales reales de tu
                    motocicleta.
                  </span>
                </div>
              </label>

              {casosLoading && (
                <div className="flex items-center gap-2 rounded-lg border border-line bg-petrol/40 px-3.5 py-3 text-xs text-slateblue">
                  <Loader2 className="h-4 w-4 animate-spin text-accent" />
                  <span>Cargando casos de demostración desde FastAPI...</span>
                </div>
              )}

              {!casosLoading && casosError && (
                <div className="rounded-lg border border-line bg-petrol/40 px-3.5 py-3 text-xs text-slateblue">
                  {casosError}
                </div>
              )}

              {!casosLoading &&
                casos.map((c) => (
                  <label
                    key={c.id}
                    className={`flex items-start gap-3 rounded-lg border p-3.5 cursor-pointer transition-colors ${
                      casoSeleccionado === c.id
                        ? "border-accent bg-petrol"
                        : "border-line bg-petrol/50 hover:border-slateblue/60"
                    }`}
                  >
                    <input
                      type="radio"
                      name="modo_consulta"
                      value={c.id}
                      checked={casoSeleccionado === c.id}
                      onChange={() => setCasoSeleccionado(c.id)}
                      className="mt-1 accent-accent"
                    />
                    <div className="flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-warm">
                          Caso precargado: {ROL_LABEL[c.rol] ?? c.rol}
                        </span>
                        <span className="rounded border border-line bg-petrol-secondary px-2 py-0.5 font-mono text-[11px] text-slateblue">
                          {c.id}
                        </span>
                      </div>
                      <p className="text-xs text-slateblue leading-relaxed">
                        {c.caso}
                      </p>
                    </div>
                  </label>
                ))}
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-line">
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-petrol-secondary px-4 py-2.5 text-sm font-medium text-warm hover:border-slateblue"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Volver</span>
            </Link>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-petrol hover:bg-accent-hover disabled:opacity-60 transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Iniciando sesión...</span>
                </>
              ) : (
                <>
                  <span>Continuar al diagnóstico</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>

        {/* Panel informativo lateral fiel al mockup */}
        <aside className="lg:col-span-4 rounded-xl border border-line bg-surface p-6 space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-warm">
              <Info className="h-5 w-5 text-accent shrink-0" />
              <h2 className="text-base font-semibold">¿Es para mi moto?</h2>
            </div>
            <p className="text-sm text-slateblue leading-relaxed">
              Este asistente está pensado para motocicletas carburadas a
              gasolina de cuatro tiempos y baja o media cilindrada.
            </p>
            <p className="text-sm text-slateblue leading-relaxed">
              Si tu moto es de inyección electrónica, este diagnóstico no es el
              adecuado.
            </p>
          </div>

          <div className="border-t border-line pt-5 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              NO NECESITAS SABER DE MECÁNICA
            </p>
            <p className="text-sm text-slateblue leading-relaxed">
              El sistema hace una pregunta a la vez y te permite consultar{" "}
              <strong className="text-warm font-medium">
                ¿Por qué me preguntas esto?
              </strong>{" "}
              en cualquier paso para ver qué regla necesita ese dato.
            </p>
          </div>

          <div className="border-t border-line pt-4 flex items-start gap-2.5 text-xs text-slateblue">
            <ShieldCheck className="h-4 w-4 text-accent shrink-0 mt-0.5" />
            <span>
              Los datos de la motocicleta son informativos y no alteran las
              reglas ni factores de certeza de la base de conocimiento.
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
