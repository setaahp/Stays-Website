import { Box, Typography, Button } from '@mui/material';
import LoginIcon from '@mui/icons-material/Login';

export interface LoginRequiredPageProps {
  /** آدرس کامل صفحهٔ ورود (معمولاً شامل returnUrl) */
  loginHref: string;
  /** متن پیام (پیش‌فرض: برای ادامه وارد شوید) */
  message?: string;
}

/**
 * صفحهٔ خالی با پیام وسط و دکمهٔ انتقال به ورود.
 * وقتی کاربر لاگین نکرده باشد، فقط این محتوا نمایش داده می‌شود.
 */
export function LoginRequiredPage({ loginHref, message = 'برای ادامه وارد شوید.' }: LoginRequiredPageProps) {
  return (
    <Box
      sx={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        px: 2,
      }}
    >
      <Typography variant="h6" color="text.primary" sx={{ mb: 2, textAlign: 'center' }}>
        {message}
      </Typography>
      <Button
        component="a"
        href={loginHref}
        variant="contained"
        startIcon={<LoginIcon />}
        size="large"
        aria-label="ورود"
      >
        ورود
      </Button>
    </Box>
  );
}
