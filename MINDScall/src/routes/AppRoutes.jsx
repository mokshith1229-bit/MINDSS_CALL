import React, { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';
import Dashboard from '../pages/Dashboard';
import FormUpload from '../pages/FormUpload';
import RDReview from '../pages/RDReview';
import AutoAssignEmail from '../pages/AutoAssignEmail';
import Evaluation from '../pages/Evaluation';
import Meeting from '../pages/Meeting';
import Approval from '../pages/Approval';
import FinanceApproval from '../pages/FinanceApproval';
import Reports from '../pages/Reports';
import Settings from '../pages/Settings';
import PublicForm from '../pages/PublicForm';
import PublicReview from '../pages/PublicReview';
import PublicBatchReview from '../pages/PublicBatchReview';
import RMBatchReview from '../pages/RMBatchReview';
import PublicFinanceReview from '../pages/PublicFinanceReview';
import PublicApprovalReview from '../pages/PublicApprovalReview';
import PublicTracking from '../pages/PublicTracking';
import Login from '../pages/Login';
import RDOngoingProjects from '../pages/RDOngoingProjects';
import PresentationRecords from '../pages/PresentationRecords';
import RDCompletedProjects from '../pages/RDCompletedProjects';
import PilotProjectsList from '../pages/PilotProjectsList';
import PilotProjectWorkspace from '../pages/PilotProjectWorkspace';
import OngoingProjectWorkspace from '../pages/OngoingProjectWorkspace';
import PublicEvaluatorReview from '../pages/PublicEvaluatorReview';
import PublicIdeas from '../pages/PublicIdeas';
import PublicIdeasManagement from '../pages/PublicIdeasManagement';
import { authStore } from '../store/authStore';
import UserManagement from '../pages/UserManagement';
import FeatureManagement from '../pages/FeatureManagement';
import MeetingRequestsAdmin from '../pages/MeetingRequestsAdmin';
import TrackingManagement from '../pages/TrackingManagement';
import LabCalendar from '../pages/LabCalendar';
import SuperAdminDashboard from '../pages/dashboards/SuperAdminDashboard';
import AdminDashboard from '../pages/dashboards/AdminDashboard';
import EmployeeDashboard from '../pages/dashboards/EmployeeDashboard';
import EvaluatorDashboard from '../pages/dashboards/EvaluatorDashboard';
import HODDashboard from '../pages/dashboards/HODDashboard';
import FinanceDashboard from '../pages/dashboards/FinanceDashboard';
import DeveloperDashboard from '../pages/dashboards/DeveloperDashboard';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(authStore.getState().isAuthenticated);
  const [user, setUser] = useState(authStore.getState().user);
  const location = useLocation();

  useEffect(() => {
    return authStore.subscribe((state) => {
      setIsAuthenticated(state.isAuthenticated);
      setUser(state.user);
    });
  }, []);

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && (!user || (!allowedRoles.includes(user.role) && user.role !== 'DEVELOPER'))) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

const AppRoutes = () => {
  return (
    <Routes>
      {/* Auth route */}
      <Route path="/login" element={<Login />} />

      {/* Public form route — no layout, no sidebar, no login */}
      <Route path="/form/:slug" element={<PublicForm />} />
      <Route path="/track" element={<PublicTracking />} />
      <Route path="/public/ideas" element={<PublicIdeas />} />
      <Route path="/review/:token" element={<PublicReview />} />
      <Route path="/batch-review/:token" element={<PublicBatchReview />} />
      <Route path="/rm-batch-review/:token" element={<RMBatchReview />} />
      <Route path="/finance-review/:token" element={<PublicFinanceReview />} />
      <Route path="/approval-review/:token" element={<PublicApprovalReview />} />
      <Route path="/evaluator-review/:token" element={<PublicEvaluatorReview />} />

      {/* Admin routes — wrapped in MainLayout AND ProtectedRoute */}
      <Route path="/" element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="form-upload" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><FormUpload /></ProtectedRoute>} />
        <Route path="rd-review" element={<RDReview />} />
        <Route path="auto-assign-email" element={<AutoAssignEmail />} />
        <Route path="evaluation" element={<Evaluation />} />
        <Route path="meeting" element={<Meeting />} />
        <Route path="meeting-requests" element={<MeetingRequestsAdmin />} />
        <Route path="approval" element={<Approval />} />
        <Route path="presentation-records" element={<PresentationRecords />} />
        <Route path="rd-ongoing-projects" element={<RDOngoingProjects />} />
        <Route path="rnd-completed" element={<RDCompletedProjects />} />
        <Route path="ongoing-projects/:id" element={<OngoingProjectWorkspace />} />
        <Route path="pilot-projects" element={<PilotProjectsList />} />
        <Route path="pilot-projects/:id" element={<PilotProjectWorkspace />} />
        <Route path="finance-approval" element={<FinanceApproval />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<Settings />} />
        <Route path="user-management" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><UserManagement /></ProtectedRoute>} />
        <Route path="feature-management" element={<ProtectedRoute allowedRoles={['DEVELOPER']}><FeatureManagement /></ProtectedRoute>} />
        <Route path="tracking-management" element={<ProtectedRoute allowedRoles={['DEVELOPER']}><TrackingManagement /></ProtectedRoute>} />
        <Route path="lab-calendar" element={<LabCalendar />} />
        <Route path="public-ideas" element={<PublicIdeasManagement />} />
        
        {/* Role-specific Dashboards */}
        <Route path="dashboards/super-admin" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><SuperAdminDashboard /></ProtectedRoute>} />
        <Route path="dashboards/admin" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminDashboard /></ProtectedRoute>} />
        <Route path="dashboards/employee" element={<ProtectedRoute allowedRoles={['EMPLOYEE']}><EmployeeDashboard /></ProtectedRoute>} />
        <Route path="dashboards/evaluator" element={<ProtectedRoute allowedRoles={['EVALUATOR']}><EvaluatorDashboard /></ProtectedRoute>} />
        <Route path="dashboards/hod" element={<ProtectedRoute allowedRoles={['HOD']}><HODDashboard /></ProtectedRoute>} />
        <Route path="dashboards/finance" element={<ProtectedRoute allowedRoles={['FINANCE']}><FinanceDashboard /></ProtectedRoute>} />
        <Route path="dashboards/developer" element={<ProtectedRoute allowedRoles={['DEVELOPER']}><DeveloperDashboard /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
};

export default AppRoutes;
