import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import EngineeringRoundedIcon from '@mui/icons-material/EngineeringRounded';
import { INTERNSHIP_DASHBOARD_PATH, LOGIN_PATH, SSO_API_BASE } from '../api/config';
import { externalStartUrl } from '../utils/ssoLogin';
import { INTERNSHIP_BINA_PLATFORM_TITLE_FA } from '../config/internshipAppBranding';

const API_AUTH_CONFIG = `${SSO_API_BASE}/auth-config`;

type ExternalProvider = {
  id: string;
  displayName: string;
  startPath: string;
};

type AuthConfig = {
  passwordLoginEnabled: boolean;
  passwordLoginDisabledMessageFa: string;
  externalProviders: ExternalProvider[];
};

function currentReturnUrl(): string {
  if (typeof window === 'undefined') return INTERNSHIP_DASHBOARD_PATH;
  const fromQuery = new URLSearchParams(window.location.search).get('returnUrl');
  return fromQuery?.trim() || INTERNSHIP_DASHBOARD_PATH;
}

export function LoginPage() {
  const returnUrl = currentReturnUrl();
  const shellLoginUrl = `${LOGIN_PATH}?returnUrl=${encodeURIComponent(returnUrl)}`;

  const [configLoading, setConfigLoading] = useState(true);
  const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null);

  const externalProviders = authConfig?.externalProviders ?? [];
  const externalProvider = externalProviders[0];

  const startExternalLogin = useCallback(
    (provider: ExternalProvider) => {
      window.location.href = externalStartUrl(provider, returnUrl);
    },
    [returnUrl],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(API_AUTH_CONFIG, { credentials: 'include' });
        const json = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && json?.data) {
          setAuthConfig(json.data as AuthConfig);
        }
      } finally {
        if (!cancelled) setConfigLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        p: 2,
      }}
    >
      <Card sx={{ width: 440, maxWidth: '100%' }}>
        <CardContent>
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1 }}>
            <EngineeringRoundedIcon color="primary" />
            <Typography variant="h6" fontWeight={700}>
              {INTERNSHIP_BINA_PLATFORM_TITLE_FA}
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            برای ورود از SSO پلتفرم یا سامانه یکپارچه سازمان استفاده کنید.
          </Typography>

          {configLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
              <CircularProgress size={28} />
            </Box>
          ) : (
            <Stack spacing={1.5}>
              {externalProvider ? (
                <Button
                  variant="contained"
                  size="large"
                  fullWidth
                  endIcon={<OpenInNewRoundedIcon />}
                  onClick={() => startExternalLogin(externalProvider)}
                >
                  {externalProvider.displayName}
                </Button>
              ) : null}

              {externalProvider ? (
                <Divider>
                  <Typography variant="caption" color="text.secondary">
                    یا
                  </Typography>
                </Divider>
              ) : null}

              <Button
                variant={externalProvider ? 'outlined' : 'contained'}
                size="large"
                fullWidth
                href={shellLoginUrl}
              >
                ورود با سامانه یکپارچه (SSO)
              </Button>
            </Stack>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
