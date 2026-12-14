import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ConfigProvider } from './contexts/ConfigContext';
import { ToastProvider } from './components/ui/Toast';
import { AppShell } from './components/layout/AppShell';
import { AdminRoute, ProtectedRoute } from './components/layout/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { HomePage } from './pages/HomePage';
import { RoutinesPage } from './pages/RoutinesPage';
import { RoutineEditorPage } from './pages/RoutineEditorPage';
import { ExercisesPage } from './pages/ExercisesPage';
import { TrainPage } from './pages/TrainPage';
import { WorkoutSessionPage } from './pages/WorkoutSessionPage';
import { ProgressPage } from './pages/ProgressPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/AdminPage';
import { NotFoundPage } from './pages/NotFoundPage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ConfigProvider>
          <ToastProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<ProtectedRoute />}>
                <Route element={<AppShell />}>
                  <Route index element={<HomePage />} />
                  <Route path="rutinas" element={<RoutinesPage />} />
                  <Route path="rutinas/:id" element={<RoutineEditorPage />} />
                  <Route path="ejercicios" element={<ExercisesPage />} />
                  <Route path="entrenar" element={<TrainPage />} />
                  <Route path="entrenar/sesion/:workoutId" element={<WorkoutSessionPage />} />
                  <Route path="progreso" element={<ProgressPage />} />
                  <Route path="perfil" element={<ProfilePage />} />
                  <Route element={<AdminRoute />}>
                    <Route path="admin/*" element={<AdminPage />} />
                  </Route>
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Route>
            </Routes>
          </ToastProvider>
        </ConfigProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
