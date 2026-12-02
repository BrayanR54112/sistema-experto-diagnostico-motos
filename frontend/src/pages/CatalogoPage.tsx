import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  FlaskConical,
  Home,
  Loader2,
  RefreshCw,
  Wrench,
} from "lucide-react";
import { useDiagnostico } from "../context/DiagnosticoContext";
import { ApiError, expertApi } from "../services/api";
import type { CasoResumen, ReglasResponse } from "../types/expert";

const ROL_BADGE: Record<string, { texto: string; clase: string }> = {
  concluye: {
    texto: "Escenario: Concluye",
    clase: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  },
  no_concluye: {
    texto: "Escenario: Sin conclusión",
    clase: "border-line bg-petrol-secondary text-slateblue",
  },
  conflicto: {
    texto: "Escenario: Conflicto",
    clase: "border-accent/50 bg-accent/15 text-accent",
  },
};

export function CatalogoPage() {
  const navigate = useNavigate();
  const { iniciarConsulta, setMotoInfo, loading: creandoSesion } = useDiagnostico();

  const [tab, setTab] = useState<"casos" | "reglas">("casos");
  const [casos, setCasos] = useState<CasoResumen[]>([]);
  const [reglasData, setReglasData] = useState<ReglasResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [iniciandoCasoId, setIniciandoCasoId] = useState<string | null>(null);

  async function cargarCatalogo() {
    setLoading(true);
    setError(null);
    try {
      const [resCasos, resReglas] = await Promise.all([
        expertApi.getCasos(),
        expertApi.getReglas(),
      ]);
      setCasos(resCasos.casos);
      setReglasData(resReglas);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : "No se pudo cargar el catálogo desde el backend."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void cargarCatalogo();
  }, []);

  async function handleIniciarCaso(caso: CasoResumen) {
    setIniciandoCasoId(caso.id);
    setMotoInfo({
      marca: "Demostración",
      modelo: caso.id,
      cilindrada: "",
      anio: "",
      alimentacion: "Carburador",
    });
    const nueva = await iniciarConsulta(caso.id);
    setIniciandoCasoId(null);
    if (nueva) {
      navigate("/diagnostico");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            CATÁLOGO DEL SISTEMA EXPERTO
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-warm">
            Casos de demostración y base de conocimiento
          </h1>
          <p className="text-sm text-slateblue">
            Datos servidos en vivo desde{" "}
            <code className="font-mono text-warm/90">GET /api/casos</code> y{" "}
            <code className="font-mono text-warm/90">GET /api/reglas</code>.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-line bg-surface p-1 self-start">
          <button
            type="button"
            onClick={() => setTab("casos")}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              tab === "casos"
                ? "bg-accent text-petrol"
                : "text-slateblue hover:text-warm"
            }`}
          >
            <FlaskConical className="h-4 w-4" />
            <span>Casos ({casos.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("reglas")}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              tab === "reglas"
                ? "bg-accent text-petrol"
                : "text-slateblue hover:text-warm"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>Reglas ({reglasData?.total ?? 0})</span>
          </button>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-3 py-16 text-slateblue">
          <Loader2 className="h-5 w-5 animate-spin text-accent" />
          <span>Consultando catálogo en FastAPI...</span>
        </div>
      )}

      {!loading && error && (
        <div className="rounded-xl border border-accent bg-surface p-6 space-y-4">
          <div className="flex items-start gap-3 text-sm text-warm">
            <AlertCircle className="h-5 w-5 text-accent shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={cargarCatalogo}
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-petrol-secondary px-4 py-2 text-xs font-semibold text-warm hover:border-accent"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reintentar</span>
          </button>
        </div>
      )}

      {!loading && !error && tab === "casos" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {casos.map((caso) => {
            const badge = ROL_BADGE[caso.rol] ?? {
              texto: caso.rol,
              clase: "border-line bg-petrol-secondary text-slateblue",
            };
            const sintoma = caso.hechos["sintoma_principal"]?.valor ?? "—";
            const cargandoEste = creandoSesion && iniciandoCasoId === caso.id;

            return (
              <article
                key={caso.id}
                className="flex flex-col justify-between rounded-xl border border-line bg-surface p-6 space-y-5"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded-md border px-2.5 py-0.5 text-xs font-semibold ${badge.clase}`}
                    >
                      {badge.texto}
                    </span>
                    <span className="font-mono text-xs text-slateblue">
                      {caso.total_hechos} hechos
                    </span>
                  </div>

                  <h2 className="text-base font-bold text-warm leading-snug">
                    {caso.caso}
                  </h2>

                  <div className="rounded-lg border border-line bg-petrol px-3.5 py-2.5 text-xs space-y-1">
                    <div className="flex justify-between gap-2">
                      <span className="text-slateblue">Identificador:</span>
                      <code className="font-mono text-warm">{caso.id}</code>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slateblue">Síntoma principal:</span>
                      <code className="font-mono text-accent">
                        {String(sintoma)}
                      </code>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={creandoSesion}
                  onClick={() => handleIniciarCaso(caso)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-petrol hover:bg-accent-hover disabled:opacity-60 transition-colors"
                >
                  {cargandoEste ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Iniciando...</span>
                    </>
                  ) : (
                    <>
                      <span>Iniciar demostración</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </article>
            );
          })}
        </div>
      )}

      {!loading && !error && tab === "reglas" && reglasData && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-petrol-secondary px-5 py-3.5 text-xs sm:text-sm">
            <span className="font-semibold text-warm">
              {reglasData.nombre_bc}
            </span>
            <span className="font-mono text-slateblue">
              {reglasData.total} reglas · Umbral FC &gt;{" "}
              {reglasData.umbral_cf.toFixed(2).replace(".", ",")}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {reglasData.reglas.map((r) => (
              <article
                key={r.id}
                className="rounded-xl border border-line bg-surface p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-petrol px-2 py-0.5 font-mono text-xs font-bold text-accent border border-line">
                      {r.id}
                    </span>
                    <span className="text-xs font-mono text-slateblue">
                      Prioridad {r.prioridad} · FC {r.cf_texto}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${
                      r.atencion === "casa"
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                        : "border-accent/50 bg-accent/15 text-accent"
                    }`}
                  >
                    {r.atencion === "casa" ? (
                      <>
                        <Home className="h-3 w-3" />
                        <span>Casa</span>
                      </>
                    ) : (
                      <>
                        <Wrench className="h-3 w-3" />
                        <span>Taller</span>
                      </>
                    )}
                  </span>
                </div>

                <h3 className="text-base font-bold text-warm">
                  {r.diagnostico_nombre}
                </h3>

                <div className="rounded-lg border border-line bg-petrol p-3 font-mono text-xs space-y-1 text-warm/95">
                  {r.si.map((cond, idx) => (
                    <div key={`${r.id}-${cond.hecho}-${idx}`}>
                      <span className="text-accent font-semibold">
                        {idx === 0 ? "SI" : "Y "}
                      </span>{" "}
                      {cond.expresion}
                    </div>
                  ))}
                  <div className="pt-1 border-t border-line/60">
                    <span className="text-emerald-300 font-semibold">
                      ENTONCES
                    </span>{" "}
                    {r.entonces_clave} = {r.entonces_valor}
                  </div>
                </div>

                <p className="text-xs text-slateblue leading-relaxed">
                  {r.porque}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
