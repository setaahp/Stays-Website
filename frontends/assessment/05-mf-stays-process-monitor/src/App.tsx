import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { InstancesPage } from './pages/InstancesPage';
import { ProcessDashboardPage } from './pages/ProcessDashboardPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename="/flow-monitor">
        <div className="app-shell">
          <header className="app-shell__bar">
            <span className="app-shell__brand">Stays · Process Monitor</span>
            <nav className="app-shell__nav">
              <a href="/flow-monitor/instances">Instances</a>
              <a href="http://127.0.0.1:3024/stays/">Stays app</a>
            </nav>
          </header>
          <Routes>
            <Route path="/" element={<Navigate to="/instances" replace />} />
            <Route path="/instances" element={<InstancesPage />} />
            <Route path="/instances/:workflowId" element={<ProcessDashboardPage />} />
          </Routes>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
