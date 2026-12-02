import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { BookOpen, Check, Wrench } from "lucide-react";

const STEPS = [
  { number: 1, label: "Inicio", path: "/" },
  { number: 2, label: "Datos de la motocicleta", path: "/moto" },
  { number: 3, label: "Diagnóstico guiado", path: "/diagnostico" },
  { number: 4, label: "Resultados", path: "/resultados" },
] as const;

function getStepIndex(pathname: string): number {
  if (pathname === "/") return 1;
  if (pathname.startsWith("/moto")) return 2;
  if (pathname.startsWith("/diagnostico")) return 3;
  if (pathname.startsWith("/resultados")) return 4;
  return 0;
}

export function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const activeStep = getStepIndex(pathname);

  return (
    <div className="min-h-screen flex flex-col bg-petrol text-warm">
      {/* Barra superior */}
      <header className="border-b border-line bg-petrol">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-1.5 text-lg font-bold tracking-wider text-warm hover:opacity-90"
          >
            <span>MOTOEXPERTO</span>
            <span className="inline-block h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
          </Link>

          <nav className="flex items-center gap-3 sm:gap-6 text-sm">
            <Link
              to="/"
              className={`hidden sm:inline-block transition-colors ${
                pathname === "/"
                  ? "text-warm font-medium"
                  : "text-slateblue hover:text-warm"
              }`}
            >
              Cómo funciona
            </Link>
            <Link
              to="/catalogo"
              className={`inline-flex items-center gap-1.5 transition-colors ${
                pathname.startsWith("/catalogo")
                  ? "text-accent font-medium"
                  : "text-slateblue hover:text-warm"
              }`}
            >
              <BookOpen className="h-4 w-4" />
              <span>Casos y reglas</span>
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-petrol-secondary px-2.5 py-1 text-xs font-medium text-slateblue">
              <Wrench className="h-3.5 w-3.5 text-accent" />
              <span className="hidden sm:inline">Motos carburadas · 4T</span>
              <span className="sm:hidden">Carburadas</span>
            </span>
          </nav>
        </div>

        {/* Stepper horizontal de 4 pasos (fiel al mockup) */}
        {activeStep > 0 && (
          <div className="border-t border-line/70 bg-petrol">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-3">
              <ol className="flex items-center justify-between gap-2">
                {STEPS.map((step, idx) => {
                  const isCompleted = activeStep > step.number;
                  const isCurrent = activeStep === step.number;
                  return (
                    <li
                      key={step.number}
                      className={`flex items-center gap-2 shrink-0 ${
                        idx < STEPS.length - 1 ? "flex-1" : ""
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                            isCurrent
                              ? "bg-accent text-petrol"
                              : isCompleted
                                ? "bg-petrol-secondary border border-line text-accent"
                                : "bg-surface border border-line text-slateblue"
                          }`}
                        >
                          {isCompleted ? (
                            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                          ) : (
                            step.number
                          )}
                        </span>
                        <span
                          className={`text-xs sm:text-sm whitespace-nowrap ${
                            isCurrent
                              ? "font-semibold text-warm"
                              : isCompleted
                                ? "hidden sm:inline text-warm/80"
                                : "hidden sm:inline text-slateblue"
                          }`}
                        >
                          {step.label}
                        </span>
                      </div>
                      {idx < STEPS.length - 1 && (
                        <div
                          className={`h-px flex-1 mx-1 sm:mx-2 ${
                            isCompleted ? "bg-accent/50" : "bg-line"
                          }`}
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        )}
      </header>

      {/* Contenido principal */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {children}
      </main>

      {/* Pie de página */}
      <footer className="border-t border-line bg-petrol">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slateblue">
          <span className="font-semibold tracking-wider text-warm/80">
            MOTOEXPERTO
          </span>
          <span>
            Orientación inicial. No sustituye la revisión de un profesional.
          </span>
        </div>
      </footer>
    </div>
  );
}
