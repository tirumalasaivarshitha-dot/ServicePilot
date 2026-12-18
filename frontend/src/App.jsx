import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './layouts/AppLayout';
import { Login, Register } from './pages/AuthPages';
import { AdminDashboard, EmployeeDashboard, TechnicianDashboard } from './pages/DashboardPages';
import { CreateTicket, TicketDetails, TicketList } from './pages/TicketPages';
import { ApprovalRequests, UserManagement } from './pages/UserPages';
import KnowledgePage, { KnowledgeArticlePage } from './pages/KnowledgePage';
import NotificationsPage from './pages/NotificationsPage';
import { NotFoundPage, ProfilePage, UnauthorizedPage } from './pages/UtilityPages';
import {
  AdminReportsPage,
  AuditLogsPage,
  FeedbackPage,
  SlaSettingsPage,
  TechnicianPerformancePage,
  TicketHistoryPage,
} from './pages/OperationalPages';

function RootRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'Admin' ? '/admin' : user.role === 'Technician' ? '/technician' : '/employee'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/" element={<RootRedirect />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/employee" element={<ProtectedRoute roles={['Employee']}><EmployeeDashboard /></ProtectedRoute>} />
              <Route path="/technician" element={<ProtectedRoute roles={['Technician']}><TechnicianDashboard /></ProtectedRoute>} />
              <Route path="/admin" element={<ProtectedRoute roles={['Admin']}><AdminDashboard /></ProtectedRoute>} />
              <Route path="/tickets" element={<TicketList />} />
              <Route path="/tickets/create" element={<ProtectedRoute roles={['Employee', 'Admin']}><CreateTicket /></ProtectedRoute>} />
              <Route path="/tickets/:id" element={<TicketDetails />} />
              <Route path="/users" element={<ProtectedRoute roles={['Admin']}><UserManagement /></ProtectedRoute>} />
              <Route path="/admin/approvals" element={<ProtectedRoute roles={['Admin']}><ApprovalRequests /></ProtectedRoute>} />
              <Route path="/admin/employees" element={<ProtectedRoute roles={['Admin']}><UserManagement role="Employee" /></ProtectedRoute>} />
              <Route path="/admin/technicians" element={<ProtectedRoute roles={['Admin']}><UserManagement role="Technician" /></ProtectedRoute>} />
              <Route path="/admin/reports" element={<ProtectedRoute roles={['Admin']}><AdminReportsPage /></ProtectedRoute>} />
              <Route path="/admin/feedback" element={<ProtectedRoute roles={['Admin']}><FeedbackPage /></ProtectedRoute>} />
              <Route path="/admin/settings" element={<ProtectedRoute roles={['Admin']}><SlaSettingsPage /></ProtectedRoute>} />
              <Route path="/admin/audit-logs" element={<ProtectedRoute roles={['Admin']}><AuditLogsPage /></ProtectedRoute>} />
              <Route path="/technician/performance" element={<ProtectedRoute roles={['Technician']}><TechnicianPerformancePage /></ProtectedRoute>} />
              <Route path="/technician/feedback" element={<ProtectedRoute roles={['Technician']}><FeedbackPage /></ProtectedRoute>} />
              <Route path="/ticket-history" element={<ProtectedRoute roles={['Employee', 'Technician', 'Admin']}><TicketHistoryPage /></ProtectedRoute>} />
              <Route path="/knowledge" element={<KnowledgePage />} />
              <Route path="/knowledge/:id" element={<KnowledgeArticlePage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/unauthorized" element={<UnauthorizedPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
