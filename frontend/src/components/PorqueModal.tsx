import { useEffect } from "react";
import { AlertCircle, CheckCircle2, Clock, HelpCircle, Loader2, X } from "lucide-react";
import type { PorqueResponse } from "../types/expert";

interface PorqueModalProps {
  open: boolean;
  loading: boolean;
  error: string | null;
  data: PorqueResponse | null;
  onClose: () => void;
}

export function PorqueModal({
  open,
  loading,
  error,
  data,
  onClose,
}: PorqueModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="porque-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-xl border border-line bg-surface p-6 text-warm"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="h-5 w-5 text-accent shrink-0" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                Explicación del motor · El porqué
              </p>
              <h2 id="porque-modal-title" className="text-lg font-semibold text-warm">
                ¿Por qué te preguntamos esto?
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-line bg-petrol-secondary p-1.5 text-slateblue hover:text-warm"
            aria-label="Cerrar explicación"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {loading && (
            <div className="flex items-center gap-3 py-8 text-sm text-slateblue justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-accent" />
              <span>Consultando explicación al motor de inferencia...</span>
            </div>
          )}

          {!loading && error && (
            <div className="flex items-start gap-3 rounded-lg border border-accent/60 bg-petrol p-4 text-sm text-warm">
              <AlertCircle className="h-5 w-5 text-accent shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!loading && !error && data && (
            <>
              <div className="rounded-lg border border-line bg-petrol p-4 space-y-2">
                <p className="text-xs uppercase tracking-wider text-slateblue">
                  Pregunta actual
                </p>
                <p className="text-sm font-medium text-warm">{data.pregunta}</p>

                {data.regla_id && (
                  <div className="pt-2 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-md border border-line bg-petrol-secondary px-2.5 py-1 text-warm font-medium">
                      Regla {data.regla_id}
                    </span>
                    {data.regla_prioridad !== null && (
                      <span className="rounded-md border border-line bg-petrol-secondary px-2.5 py-1 text-slateblue">
                        Prioridad {data.regla_prioridad}
                      </span>
                    )}
                    {data.diagnostico_objetivo_nombre && (
                      <span className="rounded-md border border-accent/50 bg-accent/10 px-2.5 py-1 text-accent font-medium">
                        Objetivo: {data.diagnostico_objetivo_nombre}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {data.premisas.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slateblue mb-2.5">
                    Condiciones que exige la regla {data.regla_id}
                  </h3>
                  <ul className="space-y-2">
                    {data.premisas.map((p, idx) => (
                      <li
                        key={`${p.hecho}-${idx}`}
                        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-sm ${
                          p.estado === "falta"
                            ? "border-accent bg-petrol"
                            : "border-line bg-petrol/60"
                        }`}
                      >
                        <code className="font-mono text-xs sm:text-sm text-warm">
                          {p.expresion}
                        </code>
                        {p.estado === "falta" && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
                            <HelpCircle className="h-3.5 w-3.5" />
                            Falta este dato
                          </span>
                        )}
                        {p.estado === "conocido" && (
                          <span className="inline-flex items-center gap-1 text-xs text-slateblue">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            Ya conocido: {String(p.valor_actual)}
                          </span>
                        )}
                        {p.estado === "pendiente" && (
                          <span className="inline-flex items-center gap-1 text-xs text-slateblue">
                            <Clock className="h-3.5 w-3.5" />
                            Todavía no se pregunta
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slateblue mb-2">
                  Explicación literal del motor
                </h3>
                <pre className="whitespace-pre-wrap rounded-lg border border-line bg-petrol p-4 font-sans text-sm leading-relaxed text-warm/95">
                  {data.explicacion_porque}
                </pre>
              </div>
            </>
          )}
        </div>

        <div className="mt-6 flex justify-end border-t border-line pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-petrol hover:bg-accent-hover transition-colors"
          >
            Entendido, volver a la pregunta
          </button>
        </div>
      </div>
    </div>
  );
}
