import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Home,
  Loader2,
  RotateCcw,
  Scale,
  Wrench,
  XCircle,
} from "lucide-react";
import { useDiagnostico } from "../context/DiagnosticoContext";
import type { ReglaCandidata } from "../types/expert";

function TarjetaReglaCandidata({
  regla,
  indice,
  esPrincipal,
}: {
  regla: ReglaCandidata;
  indice: number;
  esPrincipal: boolean;
}) {
  const numero = String(indice + 1).padStart(2, "0");

  return (
    <article
      className={`rounded-xl border p-6 space-y-5 ${
        esPrincipal
          ? "border-accent bg-surface"
          : "border-line bg-surface"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
          {esPrincipal
            ? `${numero} / REVISAR PRIMERO · Regla ${regla.id}`
            : `${numero} / ALTERNATIVA · Regla ${regla.id}`}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${
            regla.atencion === "casa"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-accent/50 bg-accent/15 text-accent"
          }`}
        >
          {regla.atencion === "casa" ? (
            <>
              <Home className="h-3.5 w-3.5" />
              <span>Se corrige en casa</span>
            </>
          ) : (
            <>
              <Wrench className="h-3.5 w-3.5" />
              <span>Llevar al taller</span>
            </>
          )}
        </span>
      </div>

      <div className="space-y-1.5">
        <h2 className="text-2xl font-bold text-warm">
          {regla.diagnostico_nombre}
        </h2>
        <p className="text-sm text-slateblue">{regla.diagnostico_texto}</p>
      </div>

      {/* Métricas reales del motor */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg border border-line bg-petrol px-3.5 py-2.5">
          <span className="block text-[11px] uppercase tracking-wider text-slateblue">
            Factor de certeza
          </span>
          <span className="font-mono text-lg font-bold text-accent">
            {regla.cf_final_texto}
          </span>
          <span className="block text-[11px] text-slateblue">
            ({Math.round(regla.cf_final * 100)}%)
          </span>
        </div>

        <div className="rounded-lg border border-line bg-petrol px-3.5 py-2.5">
          <span className="block text-[11px] uppercase tracking-wider text-slateblue">
            Prioridad
          </span>
          <span className="font-mono text-lg font-bold text-warm">
            {regla.prioridad}
          </span>
          <span className="block text-[11px] text-slateblue">Regla {regla.id}</span>
        </div>

        <div className="rounded-lg border border-line bg-petrol px-3.5 py-2.5">
          <span className="block text-[11px] uppercase tracking-wider text-slateblue">
            FC de la regla
          </span>
          <span className="font-mono text-lg font-bold text-warm">
            {regla.cf_regla_texto}
          </span>
          <span className="block text-[11px] text-slateblue">Base bc.json</span>
        </div>
      </div>

      {/* Justificación técnica original de la regla */}
      <div className="rounded-lg border border-line bg-petrol p-4 space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-slateblue">
          Justificación técnica de la regla
        </p>
        <p className="text-sm text-warm/95 leading-relaxed">
          {regla.porque_regla}
        </p>
      </div>

      {/* Condiciones evaluadas */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slateblue">
          Condiciones evaluadas
        </h3>
        <ul className="space-y-1.5">
          {regla.condiciones.map((cond, idx) => (
            <li
              key={`${cond.hecho}-${idx}`}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 rounded-lg border border-line bg-petrol/70 px-3.5 py-2 text-xs sm:text-sm"
            >
              <span className="font-mono text-warm">
                {idx === 0 ? "SI" : "Y "} {cond.expresion}
              </span>
              <span className="text-slateblue">
                Dato: <strong className="text-warm">{String(cond.valor_dado)}</strong>{" "}
                · Certeza <strong className="text-warm">{cond.cf_texto}</strong>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

export function ResultadosPage() {
  const navigate = useNavigate();
  const { motoInfo, consulta, hydrating, loading, reiniciarConsulta } =
    useDiagnostico();

  async function handleNuevoDiagnostico() {
    await reiniciarConsulta();
    navigate("/moto");
  }

  if (hydrating) {
    return (
      <div className="flex items-center justify-center gap-3 py-20 text-slateblue">
        <Loader2 className="h-5 w-5 animate-spin text-accent" />
        <span>Cargando resultados del diagnóstico...</span>
      </div>
    );
  }

  if (!consulta || consulta.estado !== "finalizada" || !consulta.resultado) {
    const enCurso = consulta?.estado === "en_curso";
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-line bg-surface p-8 text-center space-y-4">
        <ClipboardCheck className="h-10 w-10 text-accent mx-auto" />
        <h1 className="text-xl font-bold text-warm">
          {enCurso
            ? "La consulta aún está en curso"
            : "Aún no hay resultados disponibles"}
        </h1>
        <p className="text-sm text-slateblue">
          {enCurso
            ? "El motor requiere completar las preguntas pendientes antes de emitir un resultado."
            : "Inicia un diagnóstico o ejecuta uno de los casos de demostración para ver la conclusión del sistema experto."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to={enCurso ? "/diagnostico" : "/moto"}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-petrol hover:bg-accent-hover"
          >
            <span>{enCurso ? "Continuar diagnóstico" : "Iniciar diagnóstico"}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/catalogo"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-petrol-secondary px-4 py-2.5 text-sm font-medium text-warm"
          >
            <BookOpen className="h-4 w-4 text-accent" />
            <span>Ver casos y reglas</span>
          </Link>
        </div>
      </div>
    );
  }

  const res = consulta.resultado;
  const motoResumen = [
    [motoInfo.marca, motoInfo.modelo].filter(Boolean).join(" "),
    motoInfo.cilindrada,
    motoInfo.anio,
    motoInfo.alimentacion,
  ]
    .filter(Boolean)
    .join(" · ");

  const tituloPagina =
    res.tipo === "concluye"
      ? "Una pista clara para el siguiente paso."
      : res.tipo === "conflicto"
        ? "Se detectó un conflicto entre posibles causas."
        : "No se obtuvo un diagnóstico concluyente.";

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          {res.tipo === "concluye" && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Escenario: Conclusión única</span>
            </span>
          )}
          {res.tipo === "conflicto" && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-accent/60 bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent">
              <Scale className="h-3.5 w-3.5" />
              <span>Escenario: Conflicto resuelto por prioridad</span>
            </span>
          )}
          {res.tipo === "sin_conclusion" && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-petrol-secondary px-2.5 py-1 text-xs font-semibold text-warm">
              <AlertTriangle className="h-3.5 w-3.5 text-accent" />
              <span>Escenario: Sin conclusión</span>
            </span>
          )}
          {consulta.caso_id && (
            <span className="rounded-md border border-line bg-surface px-2.5 py-1 font-mono text-xs text-slateblue">
              {consulta.caso_id}
            </span>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-warm">
          {tituloPagina}
        </h1>
        <p className="text-sm text-slateblue">{motoResumen}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Columna izquierda principal */}
        <div className="lg:col-span-8 space-y-6">
          {/* ESCENARIO B: Explicación del conflicto por prioridad */}
          {res.tipo === "conflicto" && res.candidatas.length >= 2 && (
            <section className="rounded-xl border border-accent bg-petrol-secondary p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-accent">
                <Scale className="h-5 w-5 shrink-0" />
                <h2 className="text-base font-bold">
                  Resolución de conflicto ({res.candidatas.length} reglas
                  candidatas)
                </h2>
              </div>
              <p className="text-sm text-warm leading-relaxed">
                Se activaron simultáneamente{" "}
                <strong>{res.candidatas.length} reglas</strong> con diagnósticos
                distintos. El motor prioriza la regla{" "}
                <strong className="font-mono text-accent">
                  {res.candidatas[0].id}
                </strong>{" "}
                ({res.candidatas[0].diagnostico_nombre}, prioridad{" "}
                <strong>{res.candidatas[0].prioridad}</strong>, FC{" "}
                <strong>{res.candidatas[0].cf_final_texto}</strong>) sobre{" "}
                <strong className="font-mono">{res.candidatas[1].id}</strong>{" "}
                ({res.candidatas[1].diagnostico_nombre}, prioridad{" "}
                <strong>{res.candidatas[1].prioridad}</strong>, FC{" "}
                <strong>{res.candidatas[1].cf_final_texto}</strong>). Las demás
                quedan como alternativas.
              </p>
            </section>
          )}

          {/* ESCENARIO A y B: Reglas candidatas */}
          {res.candidatas.length > 0 && (
            <div className="space-y-4">
              {res.candidatas.map((regla, idx) => (
                <TarjetaReglaCandidata
                  key={regla.id}
                  regla={regla}
                  indice={idx}
                  esPrincipal={idx === 0}
                />
              ))}
            </div>
          )}

          {/* ESCENARIO C: Sin conclusión */}
          {res.tipo === "sin_conclusion" && (
            <section className="rounded-xl border border-accent/70 bg-surface p-6 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-6 w-6 text-accent shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <h2 className="text-xl font-bold text-warm">
                    El sistema no concluye un diagnóstico
                  </h2>
                  <p className="text-sm text-slateblue leading-relaxed">
                    El motor no inventa un diagnóstico: con los datos
                    ingresados, ninguna regla del grupo de síntomas cumplió
                    todas sus condiciones por encima del umbral de certeza (
                    {consulta.umbral_cf.toFixed(2).replace(".", ",")}).
                  </p>
                </div>
              </div>

              {res.datos_con_duda.length > 0 && (
                <div className="rounded-lg border border-line bg-petrol p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slateblue">
                    Datos ingresados con duda (certeza &lt; 100%)
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {res.datos_con_duda.map((d) => (
                      <span
                        key={d.hecho}
                        className="rounded-md border border-line bg-petrol-secondary px-2.5 py-1 font-mono text-xs text-warm"
                      >
                        {d.hecho}: FC {d.cf_texto}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Reglas descartadas */}
          {res.descartadas.length > 0 && (
            <section className="rounded-xl border border-line bg-surface p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slateblue">
                  Reglas descartadas del grupo ({res.descartadas.length})
                </h2>
              </div>
              <ul className="space-y-2.5">
                {res.descartadas.map((desc) => (
                  <li
                    key={desc.id}
                    className="rounded-lg border border-line bg-petrol p-3.5 space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-warm">
                        <XCircle className="h-4 w-4 text-slateblue shrink-0" />
                        <span className="font-mono">{desc.id}</span>
                        <span>— {desc.diagnostico_nombre}</span>
                      </span>
                      <span className="font-mono text-xs text-slateblue">
                        Prioridad {desc.prioridad} · FC {desc.cf_regla_texto}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slateblue pl-6">
                      Motivo: {desc.motivo}.
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Explicación completa literal del motor (Consulta.como()) */}
          <section className="rounded-xl border border-line bg-surface p-6 space-y-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-accent" />
              <h2 className="text-xs font-semibold uppercase tracking-[0.15em] text-slateblue">
                EXPLICACIÓN COMPLETA DEL MOTOR (EL CÓMO)
              </h2>
            </div>
            <pre className="whitespace-pre-wrap rounded-lg border border-line bg-petrol p-4 font-sans text-xs sm:text-sm leading-relaxed text-warm/95 overflow-x-auto">
              {res.explicacion_como}
            </pre>
          </section>
        </div>

        {/* Barra lateral derecha */}
        <aside className="lg:col-span-4 space-y-4">
          <section className="rounded-xl border border-line bg-surface p-5 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.15em] text-slateblue">
              RESPUESTAS REGISTRADAS ({consulta.historial.length})
            </h3>
            <ol className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {consulta.historial.map((item, idx) => (
                <li
                  key={`${item.hecho}-${idx}`}
                  className="rounded-lg border border-line bg-petrol p-3 space-y-1"
                >
                  <p className="text-xs text-slateblue">{item.pregunta}</p>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-warm">
                      {item.valor_etiqueta}
                    </span>
                    <span className="font-mono text-xs text-accent">
                      {item.cf_porcentaje}%
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-xl border border-line bg-surface p-5 space-y-3">
            <h3 className="text-sm font-semibold text-warm">
              Acciones siguientes
            </h3>
            <p className="text-xs text-slateblue leading-relaxed">
              Orientación generada estrictamente con base en las 12 reglas de la
              base de conocimiento y tus respuestas. No sustituye la inspección
              física de un mecánico.
            </p>
            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleNuevoDiagnostico}
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-petrol hover:bg-accent-hover transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Nuevo diagnóstico</span>
              </button>
              <Link
                to="/catalogo"
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-petrol-secondary px-4 py-2.5 text-sm font-medium text-warm hover:border-accent/70 transition-colors"
              >
                <BookOpen className="h-4 w-4 text-accent" />
                <span>Ver casos demo y reglas</span>
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
