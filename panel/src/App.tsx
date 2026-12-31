import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './auth/AuthProvider';
import { RequireAuth } from './auth/RequireAuth';
import { LoginPage } from './auth/LoginPage';
import { Shell } from './components/Shell';
import { DashboardPage } from './pages/DashboardPage';
import { GastosPage } from './pages/GastosPage';
import { LeadsPage } from './pages/LeadsPage';
import { PropiedadesPage } from './pages/PropiedadesPage';
import { KycPage } from './pages/KycPage';
import { ContratosPage } from './pages/ContratosPage';
import { CartasPage } from './pages/CartasPage';
import { CaptacionPage } from './pages/CaptacionPage';
import { BorradoresPage } from './pages/BorradoresPage';
import { PlaceholderPage } from './pages/PlaceholderPage';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename="/panel">
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              element={
                <RequireAuth>
                  <Shell />
                </RequireAuth>
              }
            >
              <Route path="/" element={<DashboardPage />} />
              <Route path="/leads" element={<LeadsPage />} />
              <Route path="/propiedades" element={<PropiedadesPage />} />
              <Route path="/busquedas" element={<PlaceholderPage titulo="Búsquedas activas" />} />
              <Route path="/publicidad" element={<PlaceholderPage titulo="Publicidad inteligente" />} />
              <Route path="/captacion" element={<CaptacionPage />} />
              <Route path="/kyc" element={<KycPage />} />
              <Route path="/contratos" element={<ContratosPage />} />
              <Route path="/cartas" element={<CartasPage />} />
              <Route path="/borradores" element={<BorradoresPage />} />
              <Route path="/gastos" element={<GastosPage />} />
              <Route path="/comisiones" element={<PlaceholderPage titulo="Comisiones" />} />
              <Route path="/calculadoras" element={<PlaceholderPage titulo="Calculadoras" />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
