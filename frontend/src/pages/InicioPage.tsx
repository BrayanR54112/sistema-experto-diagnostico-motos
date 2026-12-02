import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Clock, ShieldAlert } from "lucide-react";

const PASOS_RESUMEN = [
  {
    numero: "01",
    titulo: "Cuéntanos qué notas",
    descripcion:
      "No enciende, pierde fuerza, se recalienta, hace ruidos o da tirones. Empieza por el síntoma principal.",
  },
  {
    numero: "02",
    titulo: "Responde a tu ritmo",
    descripcion:
      "Una pregunta a la vez, con opciones claras, ajuste del factor de certeza y explicación de cada pregunta.",
  },
  {
    numero: "03",
    titulo: "Encuentra por dónde empezar",
    descripcion:
      "Diagnóstico con prioridad, factor de certeza, reglas evaluadas e indicación de casa o taller.",
  },
];

export function InicioPage() {
  return (
    <div className="space-y-10">
      {/* Sección principal en 2 columnas fiel al mockup */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center pt-2 sm:pt-6">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            MENOS DUDAS. MÁS CLARIDAD.
          </p>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-warm leading-[1.12]">
            Tu moto da señales.
            <br />
            Entiende qué puede estar fallando.
          </h1>

          <p className="text-base sm:text-lg text-slateblue max-w-xl leading-relaxed">
            Identifica posibles causas en motocicletas carburadas a gasolina con
            preguntas sencillas. Sin tecnicismos innecesarios y con explicación
            transparente del motor de inferencia.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/moto"
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-3 text-sm sm:text-base font-semibold text-petrol hover:bg-accent-hover transition-colors"
            >
              <span>Iniciar diagnóstico</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              to="/catalogo"
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-petrol-secondary px-4 py-3 text-sm font-medium text-warm hover:border-accent/70 transition-colors"
            >
              <BookOpen className="h-4 w-4 text-accent" />
              <span>Ver casos demo y reglas</span>
            </Link>
          </div>

          <div className="flex items-center gap-2 text-xs sm:text-sm text-slateblue">
            <Clock className="h-4 w-4 text-accent shrink-0" />
            <span>Aproximadamente 5 minutos · Sin registro · Exclusivo motos carburadas</span>
          </div>
        </div>

        {/* Tarjeta derecha "DEL SÍNTOMA A LA POSIBLE CAUSA" */}
        <aside className="lg:col-span-5 rounded-xl border border-line bg-surface p-6 space-y-5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slateblue">
            DEL SÍNTOMA A LA POSIBLE CAUSA
          </p>

          <div className="divide-y divide-line">
            {PASOS_RESUMEN.map((paso) => (
              <div
                key={paso.numero}
                className="flex items-start gap-4 py-4 first:pt-1 last:pb-1"
              >
                <span className="font-mono text-sm font-bold text-accent pt-0.5 shrink-0">
                  {paso.numero}
                </span>
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-warm">
                    {paso.titulo}
                  </h2>
                  <p className="text-sm text-slateblue leading-relaxed">
                    {paso.descripcion}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </section>

      {/* Franja inferior de seguridad y alcance técnico */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2">
        <div className="md:col-span-8 flex items-start gap-3.5 rounded-xl border border-line bg-surface px-5 py-4">
          <ShieldAlert className="h-5 w-5 text-accent shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-warm">
              Primero, tu seguridad
            </h3>
            <p className="text-xs sm:text-sm text-slateblue">
              Motor apagado y frío, en un lugar ventilado y lejos de llamas o
              chispas antes de revisar bujía, aceite o combustible.
            </p>
          </div>
        </div>

        <div className="md:col-span-4 flex flex-col justify-center rounded-xl border border-line bg-petrol-secondary px-5 py-4">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
            CARBURADOR · 4 TIEMPOS
          </span>
          <span className="text-sm text-warm mt-0.5">
            Motocicletas carburadas a gasolina · Baja y media cilindrada
          </span>
        </div>
      </section>
    </div>
  );
}
