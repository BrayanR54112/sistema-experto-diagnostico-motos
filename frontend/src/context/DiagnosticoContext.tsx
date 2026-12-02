import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ApiError, expertApi } from "../services/api";
import type {
  ConsultaEstadoResponse,
  MotoInfo,
  ResponderPayload,
} from "../types/expert";

const STORAGE_SESSION_KEY = "motoexperto_session_id";
const STORAGE_MOTO_KEY = "motoexperto_moto_info";

const DEFAULT_MOTO: MotoInfo = {
  marca: "",
  modelo: "",
  cilindrada: "",
  anio: "",
  alimentacion: "Carburador",
};

interface DiagnosticoContextValue {
  motoInfo: MotoInfo;
  setMotoInfo: (info: MotoInfo) => void;
  consulta: ConsultaEstadoResponse | null;
  loading: boolean;
  hydrating: boolean;
  error: string | null;
  limpiarError: () => void;
  iniciarConsulta: (casoId?: string | null) => Promise<ConsultaEstadoResponse | null>;
  enviarRespuesta: (payload: ResponderPayload) => Promise<ConsultaEstadoResponse | null>;
  reiniciarConsulta: () => Promise<void>;
}

const DiagnosticoContext = createContext<DiagnosticoContextValue | null>(null);

function cargarMotoInicial(): MotoInfo {
  try {
    const raw = sessionStorage.getItem(STORAGE_MOTO_KEY);
    if (!raw) return DEFAULT_MOTO;
    const parsed = JSON.parse(raw) as Partial<MotoInfo>;
    return {
      marca: parsed.marca ?? "",
      modelo: parsed.modelo ?? "",
      cilindrada: parsed.cilindrada ?? "",
      anio: parsed.anio ?? "",
      alimentacion: "Carburador",
    };
  } catch {
    return DEFAULT_MOTO;
  }
}

export function DiagnosticoProvider({ children }: { children: ReactNode }) {
  const [motoInfo, setMotoInfoState] = useState<MotoInfo>(cargarMotoInicial);
  const [consulta, setConsulta] = useState<ConsultaEstadoResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [hydrating, setHydrating] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const setMotoInfo = useCallback((info: MotoInfo) => {
    const normalized: MotoInfo = { ...info, alimentacion: "Carburador" };
    setMotoInfoState(normalized);
    try {
      sessionStorage.setItem(STORAGE_MOTO_KEY, JSON.stringify(normalized));
    } catch {
      // Ignorar errores de almacenamiento del navegador
    }
  }, []);

  useEffect(() => {
    let active = true;
    const savedId = sessionStorage.getItem(STORAGE_SESSION_KEY);
    if (!savedId) {
      setHydrating(false);
      return;
    }

    expertApi
      .obtenerConsulta(savedId)
      .then((estado) => {
        if (active) setConsulta(estado);
      })
      .catch(() => {
        if (active) {
          sessionStorage.removeItem(STORAGE_SESSION_KEY);
          setConsulta(null);
        }
      })
      .finally(() => {
        if (active) setHydrating(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const limpiarError = useCallback(() => setError(null), []);

  const iniciarConsulta = useCallback(
    async (casoId?: string | null): Promise<ConsultaEstadoResponse | null> => {
      setLoading(true);
      setError(null);
      try {
        if (consulta?.session_id) {
          await expertApi.eliminarConsulta(consulta.session_id).catch(() => undefined);
        }
        const nueva = await expertApi.crearConsulta(casoId ?? null);
        setConsulta(nueva);
        sessionStorage.setItem(STORAGE_SESSION_KEY, nueva.session_id);
        return nueva;
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.detail
            : "Ocurrió un error al iniciar la consulta.";
        setError(msg);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [consulta?.session_id]
  );

  const enviarRespuesta = useCallback(
    async (payload: ResponderPayload): Promise<ConsultaEstadoResponse | null> => {
      if (!consulta?.session_id) {
        setError("No hay una sesión de diagnóstico activa.");
        return null;
      }
      setLoading(true);
      setError(null);
      try {
        const actualizado = await expertApi.responderPregunta(
          consulta.session_id,
          payload
        );
        setConsulta(actualizado);
        return actualizado;
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.detail
            : "Ocurrió un error al enviar la respuesta.";
        setError(msg);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [consulta?.session_id]
  );

  const reiniciarConsulta = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (consulta?.session_id) {
        await expertApi.eliminarConsulta(consulta.session_id).catch(() => undefined);
      }
    } finally {
      sessionStorage.removeItem(STORAGE_SESSION_KEY);
      setConsulta(null);
      setLoading(false);
    }
  }, [consulta?.session_id]);

  return (
    <DiagnosticoContext.Provider
      value={{
        motoInfo,
        setMotoInfo,
        consulta,
        loading,
        hydrating,
        error,
        limpiarError,
        iniciarConsulta,
        enviarRespuesta,
        reiniciarConsulta,
      }}
    >
      {children}
    </DiagnosticoContext.Provider>
  );
}

export function useDiagnostico() {
  const ctx = useContext(DiagnosticoContext);
  if (!ctx) {
    throw new Error("useDiagnostico debe usarse dentro de DiagnosticoProvider");
  }
  return ctx;
}
