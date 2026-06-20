import { useCallback, useContext, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
} from '@mui/material';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import { ThemeProvider } from '@integrated-systems/shared-ui';
import { AuthContext } from '../context/AuthContext';
import {
  fetchInternshipPermitPrintData,
  type InternshipPermitPrintData,
} from '../api/permitVerification';
import { InternshipPermitPrintSheet, usePermitQrDataUrl } from '../components/InternshipPermitPrintSheet';
import '../styles/internshipPermitPrint.css';

const PRINT_STYLE_ID = 'internship-permit-print-styles';

function ensurePrintStyles() {
  if (typeof document === 'undefined' || document.getElementById(PRINT_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = PRINT_STYLE_ID;
  style.textContent = `@media print {
    body.internship-permit-print-mode * { visibility: hidden !important; }
    body.internship-permit-print-mode #internship-permit-certificate,
    body.internship-permit-print-mode #internship-permit-certificate * { visibility: visible !important; }
  }`;
  document.head.appendChild(style);
}

function PrintPreviewBody({ data }: { data: InternshipPermitPrintData }) {
  const qrDataUrl = usePermitQrDataUrl(data.qrPayload);
  return <InternshipPermitPrintSheet data={data} qrDataUrl={qrDataUrl} />;
}

export function InternshipPermitPrintHost() {
  const auth = useContext(AuthContext);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<InternshipPermitPrintData | null>(null);

  const close = useCallback(() => {
    setOpen(false);
    setError('');
    setData(null);
  }, []);

  const handlePrint = useCallback(() => {
    if (typeof window === 'undefined' || !window.print) return;
    ensurePrintStyles();
    document.body.classList.add('internship-permit-print-mode');
    const cleanup = () => {
      document.body.classList.remove('internship-permit-print-mode');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  }, []);

  useEffect(() => {
    if (!auth) return undefined;
    ensurePrintStyles();

    const onOpen = async (ev: Event) => {
      const detail = (ev as CustomEvent<{ caseId?: string; itemId?: string }>).detail || {};
      const caseId = String(detail.caseId || '').trim();
      const itemId = String(detail.itemId || '').trim();
      if (!caseId || !itemId) return;

      setOpen(true);
      setLoading(true);
      setError('');
      setData(null);
      try {
        const payload = await fetchInternshipPermitPrintData({ caseId, itemId });
        setData(payload);
      } catch (e) {
        setError((e as Error)?.message || 'بارگذاری مجوز برای چاپ ناموفق بود');
      } finally {
        setLoading(false);
      }
    };

    window.addEventListener('internship:open-permit-print', onOpen);
    return () => window.removeEventListener('internship:open-permit-print', onOpen);
  }, [auth]);

  if (!auth) return null;

  return (
    <ThemeProvider storageKey="internship-theme" defaultMode="light">
      <Dialog open={open} onClose={close} fullWidth maxWidth="md">
        <DialogTitle sx={{ fontWeight: 900 }}>پیش‌نمایش مجوز — آماده چاپ</DialogTitle>
        <DialogContent dividers sx={{ bgcolor: '#f8fafc' }}>
          {loading ? (
            <Stack alignItems="center" py={6}>
              <CircularProgress />
            </Stack>
          ) : error ? (
            <Alert severity="error">{error}</Alert>
          ) : data ? (
            <Box sx={{ py: 1 }}>
              <PrintPreviewBody data={data} />
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 2, py: 1.5 }}>
          <Button onClick={close} startIcon={<CloseOutlinedIcon />} color="inherit">
            بستن
          </Button>
          <Button
            onClick={handlePrint}
            variant="contained"
            color="success"
            startIcon={<PrintOutlinedIcon />}
            disabled={!data || loading}
          >
            پرینت مجوز
          </Button>
        </DialogActions>
      </Dialog>
    </ThemeProvider>
  );
}
