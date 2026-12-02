export interface MotoInfo {
  marca: string;
  modelo: string;
  cilindrada: string;
  anio: string;
  alimentacion: "Carburador";
}

export interface OpcionPregunta {
  valor: string;
  etiqueta: string;
}

export interface SugerenciaCaso {
  valor: string | number;
  cf: number;
  cf_porcentaje: number;
  origen: string;
}

export interface PreguntaActual {
  hecho: string;
  pregunta: string;
  corto: string;
  tipo: "opciones" | "numerico";
  opciones: OpcionPregunta[];
  regla_id: string | null;
  sugerencia_caso: SugerenciaCaso | null;
}

export interface HistorialItem {
  hecho: string;
  pregunta: string;
  valor: string | number;
  valor_etiqueta: string;
  cf: number;
  cf_porcentaje: number;
  cf_texto: string;
  origen: string;
  regla_id: string | null;
}

export interface CondicionEvaluada {
  hecho: string;
  operador: string;
  esperado: string | number;
  expresion: string;
  valor_dado: string | number;
  cf: number;
  cf_texto: string;
}

export interface ReglaCandidata {
  id: string;
  prioridad: number;
  cf_regla: number;
  cf_regla_texto: string;
  cf_final: number;
  cf_final_texto: string;
  diagnostico_codigo: string;
  diagnostico_nombre: string;
  diagnostico_texto: string;
  atencion: "casa" | "taller";
  porque_regla: string;
  condiciones: CondicionEvaluada[];
}

export interface ReglaDescartada {
  id: string;
  prioridad: number;
  cf_regla: number;
  cf_regla_texto: string;
  diagnostico_codigo: string;
  diagnostico_nombre: string;
  hecho_fallido: string;
  motivo: string;
  indice_condicion: number;
}

export interface DiagnosticoPrincipal {
  codigo: string;
  nombre: string;
  texto: string;
  atencion: "casa" | "taller";
  regla_id: string;
  prioridad: number;
  cf: number;
  cf_texto: string;
}

export interface DatoConDuda {
  hecho: string;
  cf: number;
  cf_texto: string;
}

export interface ResultadoConsulta {
  tipo: "concluye" | "conflicto" | "sin_conclusion";
  diagnostico_principal: DiagnosticoPrincipal | null;
  candidatas: ReglaCandidata[];
  descartadas: ReglaDescartada[];
  datos_con_duda: DatoConDuda[];
  explicacion_como: string;
}

export interface ConsultaEstadoResponse {
  session_id: string;
  estado: "en_curso" | "finalizada";
  caso_id: string | null;
  caso_nombre: string | null;
  umbral_cf: number;
  pregunta_actual: PreguntaActual | null;
  historial: HistorialItem[];
  resultado: ResultadoConsulta | null;
}

export interface PremisaEstado {
  hecho: string;
  operador: string;
  esperado: string | number;
  expresion: string;
  estado: "falta" | "conocido" | "pendiente";
  valor_actual: string | number | null;
}

export interface PorqueResponse {
  session_id: string;
  hecho: string;
  pregunta: string;
  regla_id: string | null;
  regla_prioridad: number | null;
  diagnostico_objetivo_codigo: string | null;
  diagnostico_objetivo_nombre: string | null;
  premisas: PremisaEstado[];
  explicacion_porque: string;
}

export interface EliminarConsultaResponse {
  session_id: string;
  eliminada: boolean;
  mensaje: string;
}

export interface CasoHechoDato {
  valor: string | number;
  cf: number;
  origen?: string;
  clase?: string;
}

export interface CasoResumen {
  id: string;
  rol: "concluye" | "no_concluye" | "conflicto" | string;
  caso: string;
  total_hechos: number;
  hechos: Record<string, CasoHechoDato>;
}

export interface CasosResponse {
  total: number;
  casos: CasoResumen[];
}

export interface ReglaCondicion {
  hecho: string;
  operador: string;
  valor: string | number;
  expresion: string;
}

export interface ReglaCatalogo {
  id: string;
  prioridad: number;
  cf: number;
  cf_texto: string;
  si: ReglaCondicion[];
  entonces_clave: string;
  entonces_valor: string;
  diagnostico_nombre: string;
  diagnostico_texto: string;
  atencion: "casa" | "taller";
  porque: string;
}

export interface ReglasResponse {
  nombre_bc: string;
  umbral_cf: number;
  total: number;
  reglas: ReglaCatalogo[];
}

export interface ResponderPayload {
  hecho: string;
  valor: string | number;
  cf: number;
  origen?: string;
}
