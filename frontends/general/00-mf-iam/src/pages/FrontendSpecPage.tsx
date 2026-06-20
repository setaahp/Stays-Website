import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Paper } from '@mui/material';
import {
  Box,
  Typography,
  Button,
  Alert,
  DataGrid,
  Progress,
  Checkbox,
} from '@integrated-systems/shared-ui';
import type { DataGridColumn } from '@integrated-systems/shared-ui';
import UploadIcon from '@mui/icons-material/Upload';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { iamApi, type FrontendAccessSectionItem, type FrontendSpecExportFrontend } from '../api/client';
import { getComponentAccessObject } from '../utils/getComponentAccessObject';

const access = (componentName: string) => getComponentAccessObject('/frontend-spec', '/', componentName);

const frontendListColumns: DataGridColumn<{ slug: string; count: number }>[] = [
  {
    key: 'slug',
    label: 'فرانت',
    bold: true,
    cellSx: { fontFamily: 'monospace', direction: 'ltr' },
    render: (r) => (
      <Link
        to={`/frontend-spec/${encodeURIComponent(r.slug)}`}
        style={{ color: 'inherit', fontWeight: 600, textDecoration: 'none' }}
      >
        {r.slug}
      </Link>
    ),
  },
  { key: 'count', label: 'تعداد بخش‌ها', render: (r) => `${r.count} (مسیر + کامپوننت)` },
];

export function FrontendSpecPage() {
  const [sections, setSections] = useState<FrontendAccessSectionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [overwriteRoles, setOverwriteRoles] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [importAlertSeverity, setImportAlertSeverity] = useState<'success' | 'warning' | 'error'>('success');
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [error, setError] = useState<string | null>(null);

  const fetchSections = useCallback(() => {
    setLoading(true);
    setError(null);
    iamApi
      .frontendSpecGetSections()
      .then((r) => {
        setSections(r.data || []);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : 'خطا در بارگذاری.');
        setSections([]);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchSections();
  }, [fetchSections]);

  const handleImportFromFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    setImportMessage(null);
    try {
      const text = await file.text();
      const json = JSON.parse(text) as { frontends?: FrontendSpecExportFrontend[] };
      if (!Array.isArray(json?.frontends) || json.frontends.length === 0) {
        throw new Error('فایل باید شامل آرایهٔ frontends باشد.');
      }
      const result = await iamApi.frontendSpecImport(json, overwriteRoles);
      setImportAlertSeverity('success');
      setImportMessage(`ایمپورت انجام شد: ${result.created ?? 0} ایجاد، ${result.updated ?? 0} به‌روزرسانی.`);
      fetchSections();
    } catch (err) {
      setImportAlertSeverity('error');
      setImportMessage(err instanceof Error ? err.message : 'خطا در خواندن یا ایمپورت فایل.');
    } finally {
      setImporting(false);
    }
  };

  const frontendList = (() => {
    const map = new Map<string, number>();
    for (const s of sections) {
      map.set(s.frontend_slug, (map.get(s.frontend_slug) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([slug, count]) => ({ slug, count }))
      .sort((a, b) => a.slug.localeCompare(b.slug));
  })();

  return (
    <Box>
      <Typography variant="h6" sx={{ mb: 2 }}>
        بخش‌های فرانت و نگاشت نقش
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        فایل JSON خروجی فرانت (شامل آرایهٔ <Box component="span" sx={{ fontFamily: 'monospace', direction: 'ltr' }}>frontends</Box>) را ایمپورت کنید.
        سپس یک فرانت را انتخاب کنید و برای هر بخش آن، نقش‌های مجاز را تنظیم کنید.
      </Typography>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mb: 2 }}>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={handleImportFromFile}
        />
        <Button
          variant="primary"
          startIcon={importing ? <Progress variant="circular" size="sm" /> : <UploadIcon />}
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          componentAccess={access('import-frontend-spec')}
        >
          {importing ? 'در حال ایمپورت…' : 'ایمپورت از فایل JSON'}
        </Button>
        <Checkbox
          checked={overwriteRoles}
          onChange={(e) => setOverwriteRoles(e.target.checked)}
          disabled={importing}
          label="بازنویسی نقش‌های قبلی (خالی کردن نقش‌های موجود)"
          componentAccess={access('import-frontend-spec')}
        />
      </Box>

      {importMessage && (
        <Box sx={{ mb: 2 }}>
          <Alert severity={importAlertSeverity} onClose={() => setImportMessage(null)}>
            {importMessage}
          </Alert>
        </Box>
      )}

      {error && (
        <Box sx={{ mb: 2 }}>
          <Alert severity="error">{error}</Alert>
        </Box>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <Progress variant="circular" size="md" />
        </Box>
      ) : (
        <FrontendListView frontendList={frontendList} onOpenFrontend={(slug) => navigate(`/frontend-spec/${encodeURIComponent(slug)}`)} />
      )}
    </Box>
  );
}

function FrontendListView({
  frontendList,
  onOpenFrontend,
}: {
  frontendList: Array<{ slug: string; count: number }>;
  onOpenFrontend: (slug: string) => void;
}) {
  return (
    <Box>
      {frontendList.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <Typography color="text.secondary">
            هنوز فرانتی ایمپورت نشده. فایل JSON را با دکمهٔ «ایمپورت از فایل JSON» بارگذاری کنید.
          </Typography>
        </Paper>
      ) : (
        <Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            یک فرانت انتخاب کنید تا بخش‌های آن و نقش‌های مجاز را تنظیم کنید:
          </Typography>
          <DataGrid<{ slug: string; count: number }>
            columns={frontendListColumns}
            data={frontendList}
            keyExtractor={(row) => row.slug}
            componentAccess={access('frontend-list')}
            actions={(row) => (
              <Button size="small" startIcon={<VisibilityIcon />} onClick={() => onOpenFrontend(row.slug)}>
                مشاهده بخش‌ها
              </Button>
            )}
          />
        </Box>
      )}
    </Box>
  );
}
