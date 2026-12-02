import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { DiagnosticoProvider } from "./context/DiagnosticoContext";
import { CatalogoPage } from "./pages/CatalogoPage";
import { DiagnosticoPage } from "./pages/DiagnosticoPage";
import { InicioPage } from "./pages/InicioPage";
import { MotoDatosPage } from "./pages/MotoDatosPage";
import { ResultadosPage } from "./pages/ResultadosPage";

export default function App() {
  return (
    <DiagnosticoProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<InicioPage />} />
          <Route path="/moto" element={<MotoDatosPage />} />
          <Route path="/diagnostico" element={<DiagnosticoPage />} />
          <Route path="/resultados" element={<ResultadosPage />} />
          <Route path="/catalogo" element={<CatalogoPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </DiagnosticoProvider>
  );
}
