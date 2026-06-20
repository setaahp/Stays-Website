import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Stack,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import QrCodeScannerOutlinedIcon from '@mui/icons-material/QrCodeScannerOutlined';
import {
  fetchInternshipPermitVerifyHistory,
  PERMIT_VERIFICATION_MODULE_ID,
  verifyInternshipPermit,
  type InternshipPermitVerifyHistoryItem,
  type InternshipPermitVerifyResult,
} from '../../api/permitVerification';
import { useInternshipModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { formatPersianDateTime } from '../../utils/persianDigits';
import { legacyRouteToModuleId } from '../../utils/internshipModuleAccess';
import { useAuth } from '../../context/AuthContext';

type ScanStatus = 'idle' | 'starting' | 'active' | 'unsupported' | 'error';

function verifyResultFa(status: string | null | undefined): string {
  const s = String(status || '').trim().toUpperCase();
  const map: Record<string, string> = {
    VERIFIED: 'معتبر',
    TAMPERED: 'مشکوک / دستکاری‌شده',
    NOT_FOUND: 'یافت نشد',
    NOT_ISSUED: 'صادر نشده',
  };
  return map[s] || s || '—';
}

function verifyChipColor(status: string | null | undefined): 'success' | 'warning' | 'error' | 'default' {
  const s = String(status || '').trim().toUpperCase();
  if (s === 'VERIFIED') return 'success';
  if (s === 'TAMPERED' || s === 'NOT_ISSUED') return 'warning';
  if (s === 'NOT_FOUND') return 'error';
  return 'default';
}

function queryTypeFa(queryType: string | null | undefined): string {
  return String(queryType || '').trim().toLowerCase() === 'scan' ? 'اسکن QR' : 'ورود دستی';
}

export function InternshipPermitVerifyPage() {
  const { effectiveRoles } = useAuth();
  const { canView } = useInternshipModuleAccess();
  const moduleId =
    legacyRouteToModuleId('workflows/permit-verify', effectiveRoles) || PERMIT_VERIFICATION_MODULE_ID;
  const allowed = canView(moduleId);

  const [tab, setTab] = useState<'manual' | 'camera'>('manual');
  const [permitNumber, setPermitNumber] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState<InternshipPermitVerifyResult | null>(null);
  const [history, setHistory] = useState<InternshipPermitVerifyHistoryItem[]>([]);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [scanStatus, setScanStatus] = useState<ScanStatus>('idle');
  const [scanMessage, setScanMessage] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<{ detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>> } | null>(
    null,
  );
  const scanTimerRef = useRef<number | null>(null);
  const scanningRef = useRef(false);

  const loadHistory = useCallback(async () => {
    setHistoryBusy(true);
    try {
      const data = await fetchInternshipPermitVerifyHistory(20, 0);
      setHistory(data.items);
    } finally {
      setHistoryBusy(false);
    }
  }, []);

  useEffect(() => {
    if (allowed) void loadHistory();
  }, [allowed, loadHistory]);

  const cleanupCamera = useCallback(() => {
    scanningRef.current = false;
    if (scanTimerRef.current != null) {
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    detectorRef.current = null;
    setScanStatus('idle');
    setScanMessage('');
  }, []);

  useEffect(() => cleanupCamera, [cleanupCamera]);

  const runVerify = useCallback(
    async (payload: { permitNumber?: string; qrPayload?: string }) => {
      setBusy(true);
      setErr('');
      try {
        const data = await verifyInternshipPermit(payload);
        setResult(data);
        await loadHistory();
      } catch (e) {
        setResult(null);
        setErr((e as Error)?.message || 'خطا در راستی‌آزمایی');
      } finally {
        setBusy(false);
      }
    },
    [loadHistory],
  );

  const beginCamera = useCallback(async () => {
    try {
      if (!('BarcodeDetector' in window)) {
        setScanStatus('unsupported');
        setScanMessage('مرورگر شما اسکن QR دوربین را پشتیبانی نمی‌کند. از ورود دستی کد مجوز استفاده کنید.');
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setScanStatus('unsupported');
        setScanMessage('دسترسی به دوربین در این محیط در دسترس نیست.');
        return;
      }

      const DetectorCtor = (window as Window & { BarcodeDetector?: new (opts: { formats: string[] }) => typeof detectorRef.current })
        .BarcodeDetector;
      if (!DetectorCtor) {
        setScanStatus('unsupported');
        setScanMessage('مرورگر شما اسکن QR دوربین را پشتیبانی نمی‌کند.');
        return;
      }

      cleanupCamera();
      const detector = new DetectorCtor({ formats: ['qr_code'] });
      detectorRef.current = detector;
      setScanStatus('starting');
      setScanMessage('');

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setScanStatus('active');
      setScanMessage('دوربین فعال است. QR روی مجوز را در کادر قرار دهید.');
      scanningRef.current = true;

      const loop = async () => {
        if (!scanningRef.current || !videoRef.current || !detectorRef.current) return;
        try {
          const codes = await detectorRef.current.detect(videoRef.current);
          const text = String(codes?.[0]?.rawValue || '').trim();
          if (text) {
            scanningRef.current = false;
            await runVerify({ qrPayload: text });
            cleanupCamera();
            return;
          }
        } catch {
          // ignore per-frame detection errors
        }
        if (scanningRef.current) {
          scanTimerRef.current = window.setTimeout(loop, 800);
        }
      };

      scanTimerRef.current = window.setTimeout(loop, 600);
    } catch (e) {
      cleanupCamera();
      setScanStatus('error');
      setScanMessage((e as Error)?.message || 'عدم دسترسی به دوربین');
    }
  }, [cleanupCamera, runVerify]);

  useEffect(() => {
    if (tab !== 'camera') cleanupCamera();
  }, [cleanupCamera, tab]);

  const statusChipColor = useMemo(() => verifyChipColor(result?.verificationStatus), [result]);

  if (!allowed) {
    return (
      <Alert severity="warning" sx={{ borderRadius: 2 }}>
        دسترسی شما به «راستی‌آزمایی مجوز کارآموزی» فعال نیست. از بخش مدیریت دسترسی نقش‌ها قابل تنظیم است.
      </Alert>
    );
  }

  return (
    <Stack spacing={2.5}>
      <Card variant="outlined" sx={{ borderRadius: 3 }}>
        <CardContent>
          <Typography variant="h6" fontWeight={900}>
            راستی‌آزمایی مجوز کارآموزی / کارورزی
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, lineHeight: 1.8 }}>
            با اسکن QR روی مجوز چاپ‌شده یا وارد کردن کد مجوز، اصالت و وضعیت صدور را بررسی کنید.
          </Typography>

          <Tabs value={tab} onChange={(_e, v) => setTab(v)} sx={{ mt: 2 }}>
            <Tab value="manual" label="ورود دستی کد مجوز" />
            <Tab value="camera" label="اسکن QR با دوربین" icon={<QrCodeScannerOutlinedIcon />} iconPosition="start" />
          </Tabs>

          {tab === 'manual' ? (
            <Box sx={{ mt: 2, display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
              <TextField
                label="کد مجوز"
                value={permitNumber}
                onChange={(e) => setPermitNumber(e.target.value)}
                size="small"
                sx={{ minWidth: 280 }}
                placeholder="INT-1405-..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && String(permitNumber).trim() && !busy) {
                    void runVerify({ permitNumber: permitNumber.trim() });
                  }
                }}
              />
              <Button
                variant="contained"
                disabled={busy || !String(permitNumber).trim()}
                onClick={() => void runVerify({ permitNumber: permitNumber.trim() })}
              >
                استعلام
              </Button>
            </Box>
          ) : (
            <Box sx={{ mt: 2 }}>
              <Stack direction="row" spacing={1.25} sx={{ mb: 1.5 }} flexWrap="wrap" useFlexGap>
                <Button
                  variant="contained"
                  disabled={scanStatus === 'active' || scanStatus === 'starting' || busy}
                  onClick={() => void beginCamera()}
                >
                  شروع اسکن
                </Button>
                <Button variant="outlined" onClick={cleanupCamera} disabled={scanStatus === 'idle'}>
                  توقف دوربین
                </Button>
              </Stack>

              <Box
                sx={{
                  position: 'relative',
                  width: '100%',
                  maxWidth: 520,
                  borderRadius: 3,
                  overflow: 'hidden',
                  bgcolor: '#111',
                  aspectRatio: '4 / 3',
                }}
              >
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  autoPlay
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block',
                  }}
                />
                {scanStatus === 'active' ? (
                  <Box
                    sx={{
                      position: 'absolute',
                      inset: '12%',
                      border: '2px dashed rgba(16,185,129,0.85)',
                      borderRadius: 2,
                      pointerEvents: 'none',
                      boxShadow: '0 0 0 9999px rgba(0,0,0,0.35)',
                    }}
                  />
                ) : null}
                {scanStatus === 'starting' ? (
                  <Stack
                    alignItems="center"
                    justifyContent="center"
                    sx={{
                      position: 'absolute',
                      inset: 0,
                      bgcolor: 'rgba(0,0,0,0.55)',
                    }}
                  >
                    <CircularProgress size={32} sx={{ color: '#fff' }} />
                    <Typography variant="caption" sx={{ color: '#fff', mt: 1 }}>
                      در حال راه‌اندازی دوربین…
                    </Typography>
                  </Stack>
                ) : null}
              </Box>

              {scanMessage ? (
                <Alert
                  severity={
                    scanStatus === 'error' ? 'error' : scanStatus === 'unsupported' ? 'warning' : 'info'
                  }
                  sx={{ mt: 1.5 }}
                >
                  {scanMessage}
                </Alert>
              ) : null}

              {scanStatus === 'unsupported' ? (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1, lineHeight: 1.8 }}>
                  برای استعلام بدون دوربین، به تب «ورود دستی کد مجوز» بروید یا محتوای QR را در فیلد زیر paste کنید.
                </Typography>
              ) : null}

              <TextField
                label="محتوای QR (JSON) — جایگزین دستی"
                multiline
                minRows={2}
                fullWidth
                size="small"
                sx={{ mt: 1.5 }}
                placeholder='{"caseId":"...","itemId":"...","permitNumber":"...","sig":"..."}'
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v && !busy) void runVerify({ qrPayload: v });
                }}
              />
            </Box>
          )}

          {busy ? <CircularProgress size={22} sx={{ mt: 2 }} /> : null}

          {err ? (
            <Alert severity="error" sx={{ mt: 2 }}>
              {err}
            </Alert>
          ) : null}

          {result ? (
            <Box sx={{ mt: 2.5, p: 2, borderRadius: 2, bgcolor: 'action.hover' }}>
              <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1.5 }}>
                <Typography fontWeight={800}>نتیجه استعلام</Typography>
                <Chip size="small" color={statusChipColor} label={verifyResultFa(result.verificationStatus)} />
              </Stack>
              {result.permit ? (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                    gap: 1.25,
                  }}
                >
                  <Typography variant="body2">
                    <strong>کد مجوز:</strong> {result.permit.permitNumber || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>مدرسه:</strong> {result.permit.school || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>استان / منطقه:</strong>{' '}
                    {[result.permit.province, result.permit.region].filter(Boolean).join(' — ') || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>نوع دوره:</strong> {result.permit.periodTypeFa || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>محل اجرا:</strong> {result.permit.locationScopeFa || '—'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>زمان صدور:</strong> {formatPersianDateTime(result.permit.issuedAt)}
                  </Typography>
                </Box>
              ) : null}
            </Box>
          ) : null}
        </CardContent>
      </Card>

      <Card variant="outlined" sx={{ borderRadius: 3 }}>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
            <Typography fontWeight={800}>تاریخچه استعلام‌های شما</Typography>
            {historyBusy ? <CircularProgress size={20} /> : null}
          </Stack>
          <Divider sx={{ mb: 1.5 }} />
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: 720 }}>
              <TableHead>
                <TableRow>
                  <TableCell>زمان</TableCell>
                  <TableCell>کد مجوز</TableCell>
                  <TableCell>نوع استعلام</TableCell>
                  <TableCell>نتیجه</TableCell>
                  <TableCell>مدرسه</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {history.map((row) => (
                  <TableRow key={row.id} hover>
                    <TableCell>{formatPersianDateTime(row.created_at)}</TableCell>
                    <TableCell>{row.permit_number || '—'}</TableCell>
                    <TableCell>{queryTypeFa(row.query_type)}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        color={verifyChipColor(row.result_status)}
                        label={verifyResultFa(row.result_status)}
                      />
                    </TableCell>
                    <TableCell>{row.school || '—'}</TableCell>
                  </TableRow>
                ))}
                {!history.length && !historyBusy ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center">
                      <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                        هنوز استعلامی ثبت نشده است.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </Box>
        </CardContent>
      </Card>
    </Stack>
  );
}
