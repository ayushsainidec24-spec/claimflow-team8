/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastStack } from './components/ToastStack';
import { ClaimFlowProvider, useClaimFlow } from './context/ClaimFlowContext';
import { ClaimDetailsPage } from './pages/ClaimDetailsPage';
import { DashboardPage } from './pages/DashboardPage';
import { DocumentsReportsPage } from './pages/DocumentsReportsPage';
import { FinalBillGridPage } from './pages/FinalBillGridPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterClaimPage } from './pages/RegisterClaimPage';
import { RegisterOtpPage } from './pages/RegisterOtpPage';
import { UsersRbacPage } from './pages/UsersRbacPage';

function ClaimFlowRouter() {
  const { route, authReady, isAuthenticated } = useClaimFlow();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center font-body text-light-on-surface-variant">
        Connecting to ClaimFlow…
      </div>
    );
  }
  if (
    !isAuthenticated &&
    !['landing', 'login', 'register', 'forgot-password'].includes(route)
  ) {
    return <LoginPage />;
  }

  switch (route) {
    case 'login':
      return <LoginPage />;
    case 'register':
      return <RegisterOtpPage />;
    case 'forgot-password':
      return <ForgotPasswordPage />;
    case 'dashboard':
      return <DashboardPage />;
    case 'register-claim':
      return <RegisterClaimPage />;
    case 'claim-details':
      return <ClaimDetailsPage />;
    case 'final-bill':
      return <FinalBillGridPage />;
    case 'documents-reports':
      return <DocumentsReportsPage />;
    case 'users-rbac':
      return <UsersRbacPage />;
    case 'landing':
    default:
      return <LandingPage />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <ClaimFlowProvider>
        <ClaimFlowRouter />
        <ToastStack />
      </ClaimFlowProvider>
    </ErrorBoundary>
  );
}
