import type {
  CasosResponse,
  ConsultaEstadoResponse,
  EliminarConsultaResponse,
  PorqueResponse,
  ReglasResponse,
  ResponderPayload,
} from "../types/expert";

const RAW_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";
export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(
      0,
      `No se pudo conectar con el servidor backend (${API_BASE_URL}). Verifica que FastAPI esté en ejecución.`
    );
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    let detail = `Error HTTP ${response.status}`;
    if (data && typeof data === "object" && "detail" in data) {
      const rawDetail = (data as { detail: unknown }).detail;
      if (typeof rawDetail === "string") {
        detail = rawDetail;
      } else if (Array.isArray(rawDetail) && rawDetail.length > 0) {
        const first = rawDetail[0] as { msg?: string };
        detail = first?.msg || detail;
      }
    }
    throw new ApiError(response.status, detail);
  }

  return data as T;
}

export const expertApi = {
  health: () => request<{ status: string }>("/health"),

  getCasos: () => request<CasosResponse>("/api/casos"),

  getReglas: () => request<ReglasResponse>("/api/reglas"),

  crearConsulta: (casoId?: string | null) =>
    request<ConsultaEstadoResponse>("/api/consultas", {
      method: "POST",
      body: JSON.stringify(casoId ? { caso_id: casoId } : {}),
    }),

  obtenerConsulta: (sessionId: string) =>
    request<ConsultaEstadoResponse>(`/api/consultas/${encodeURIComponent(sessionId)}`),

  responderPregunta: (sessionId: string, payload: ResponderPayload) =>
    request<ConsultaEstadoResponse>(
      `/api/consultas/${encodeURIComponent(sessionId)}/responder`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  obtenerPorque: (sessionId: string) =>
    request<PorqueResponse>(`/api/consultas/${encodeURIComponent(sessionId)}/porque`),

  eliminarConsulta: (sessionId: string) =>
    request<EliminarConsultaResponse>(
      `/api/consultas/${encodeURIComponent(sessionId)}`,
      { method: "DELETE" }
    ),
};
