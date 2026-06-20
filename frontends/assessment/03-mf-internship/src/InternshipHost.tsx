import { useEffect, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { Box, CircularProgress } from '@mui/material';
import { ThemeProvider } from '@integrated-systems/shared-ui';
import { AuthProvider, useAuth } from './context/AuthContext';
import { queryClient } from './lib/queryClient';
import { ImpersonationBanner } from './components/ImpersonationBanner';
import { InternshipQueryRoleSync } from './components/InternshipQueryRoleSync';
import LegacyAppHost from './legacy/LegacyAppHost';
import { bootstrapInternshipLaunchConfig } from './api/hqRuntime';
import { LoginPage } from './pages/LoginPage';

function FullPageLoader() {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <CircularProgress />
    </Box>
  );
}

function HostBody() {
  const { user, loading } = useAuth();
  const [launchReady, setLaunchReady] = useState(false);

  useEffect(() => {
    if (!user) {
      setLaunchReady(false);
      return;
    }
    let cancelled = false;
    bootstrapInternshipLaunchConfig()
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLaunchReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (loading) return <FullPageLoader />;

  if (!user) {
    return <LoginPage />;
  }

  if (!launchReady) return <FullPageLoader />;

  return (
    <>
      <InternshipQueryRoleSync />
      <ImpersonationBanner />
      <LegacyAppHost />
    </>
  );
}

export default function InternshipHost() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider storageKey="internship-theme" defaultMode="light">
        <AuthProvider>
          <HostBody />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
