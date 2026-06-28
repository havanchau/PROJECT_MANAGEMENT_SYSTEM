import { Navigate, Route, Routes } from 'react-router-dom';

import { LoginPage } from '@features/auth/pages/LoginPage';
import { RegisterPage } from '@features/auth/pages/RegisterPage';
import { ProtectedRoute } from '@features/auth/components/ProtectedRoute';
import { BoardPage } from '@features/board/pages/BoardPage';
import { DashboardPage } from '@features/dashboard/pages/DashboardPage';
import { ProjectSettingsPage } from '@features/projects/pages/ProjectSettingsPage';
import { ProjectsPage } from '@features/projects/pages/ProjectsPage';
import { TeamPage } from '@features/team/pages/TeamPage';
import { ProfilePage } from '@features/users/pages/ProfilePage';
import { NotFoundPage } from '@shared/components/NotFoundPage';
import { WorkspaceShell } from '@shell/WorkspaceShell/WorkspaceShell';

export const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<WorkspaceShell />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:projectId/board" element={<BoardPage />} />
          <Route path="/projects/:projectId/settings" element={<ProjectSettingsPage />} />
          <Route path="/board" element={<BoardPage />} />
          <Route path="/team" element={<TeamPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};
