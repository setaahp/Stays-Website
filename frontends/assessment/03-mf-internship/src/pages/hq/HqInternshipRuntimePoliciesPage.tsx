import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Checkbox,
  Divider,
  FormControl,
  FormControlLabel,
  FormGroup,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import SmsOutlinedIcon from '@mui/icons-material/SmsOutlined';
import RocketLaunchOutlinedIcon from '@mui/icons-material/RocketLaunchOutlined';
import {
  DEFAULT_FLOW_KEY,
  fetchInternshipBaleTemplates,
  fetchInternshipGuides,
  fetchInternshipLaunchPhases,
  fetchInternshipPublishedFlows,
  fetchInternshipRuntimePolicies,
  INTERNSHIP_REVIEW_STAGE_KEYS,
  INTERNSHIP_REVIEW_STAGE_LABELS,
  putInternshipBaleTemplates,
  putInternshipGuides,
  putInternshipLaunchPhases,
  putInternshipRuntimePolicies,
  REVIEW_STAGE_DECISIONS,
  type InternshipBaleMessageTemplatesDocument,
  type InternshipFlowRuntimePolicy,
  type InternshipGuideItem,
  type InternshipGuidesDocument,
  type InternshipLaunchPhasesDocument,
  type InternshipReviewStageGate,
  type InternshipReviewStageKey,
  type InternshipRuntimePoliciesDocument,
  type PublishedFlowSummary,
} from '../../api/hqRuntime';
import {
  getImpersonationConfig,
  putImpersonationConfig,
  type ImpersonationConfigDto,
} from '../../api/impersonation';
import { navigateLegacyHash } from '../../utils/legacyHashRoute';
import { useInternshipModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { MODULE_ACCESS_READ_ONLY_MESSAGE_FA } from '../../utils/internshipModuleAccess';
import { INTERNSHIP_ROUTE_LABELS_FA, internshipRouteLabelFa } from '../../utils/internshipRouteLabels';
import { policyWindowRangeErrorFa } from '../../utils/tehranPolicyInstant';
import { PolicyJalaliDateTimeField } from './PolicyJalaliDateTimeField';
import { HQ_EMBEDDED_HERO_SX, HQ_EMBEDDED_PAGE_SX, HQ_EMBEDDED_STACK_SX } from './hqEmbeddedLayout';

const ROLE_LABELS: Record<string, string> = {
  manager: 'مدیر هنرستان',
  region_expert: 'کارشناس منطقه',
  province_expert: 'کارشناس استان',
  hq: 'ستاد',
  student: 'هنرجو',
  supervisor: 'مربی ناظر',
  workshop_expert: 'کارشناس کارگاه',
};

const HQ_ACCORDION_SX = {
  border: 1,
  borderColor: 'divider',
  borderRadius: 2,
  '&:before': { display: 'none' },
} as const;

const KNOWN_ROUTES: Record<string, string[]> = {
  manager: [
    'dashboard', 'timing-permission', 'timing-permission-create', 'timing-approvals',
    'timing-approvals-detail', 'workflows/permit-monitoring', 'requests', 'location-review', 'classes', 'students-directory',
    'hr', 'reports-review', 'grades', 'certificate-issue', 'centers', 'internship-places', 'action-feedback',
  ],
  region_expert: [
    'dashboard',
    'workflows/hq-analytics',
    'workflows/permit-monitoring',
    'workflows/hq-users',
    'timing-approvals',
    'timing-approvals-detail',
    'requests',
    'course-approval',
    'certificate-approve',
    'centers',
    'reports-list',
    'action-feedback',
  ],
  province_expert: [
    'dashboard',
    'workflows/hq-analytics',
    'workflows/permit-monitoring',
    'workflows/hq-users',
    'timing-approvals',
    'timing-approvals-detail',
    'requests',
    'course-approval',
    'certificate-approve',
    'reports-list',
    'action-feedback',
  ],
  hq: [
    'dashboard',
    'workflows/hq-analytics',
    'workflows/permit-monitoring',
    'workflows/hq-runtime',
    'workflows/hq-impersonate',
    'workflows/hq-role-access',
    'workflows/hq-reset',
    'workflows/hq-users',
    'timing-approvals',
    'timing-approvals-detail',
    'hq-settings',
    'requests',
    'course-approval',
    'certificate-approve',
    'reports-list',
    'centers',
    'internship-places',
    'action-feedback',
  ],
  student: ['dashboard', 'requests', 'location', 'reports', 'experiences', 'survey', 'centers', 'certificate'],
  supervisor: ['dashboard', 'requests', 'my-classes', 'reports-review', 'grade-entry', 'survey-results', 'location-verify', 'internship-places'],
  workshop_expert: ['dashboard', 'requests', 'my-classes', 'reports-review', 'grade-entry', 'survey-results', 'location-verify', 'internship-places'],
};

function defaultImpersonation(): ImpersonationConfigDto {
  return {
    enabled: false,
    ttlMinutes: 60,
    allowedActorRoleBranches: [
      'apps.internship.roles.app-manager',
      'apps.pre-register.roles.app-manager',
      'roles.admin',
    ],
    requiredActorOrgPath: 'IR2O2',
  };
}

function defaultPolicy(): InternshipFlowRuntimePolicy {
  return {
    availability: {
      useWindow: false,
      startAt: '',
      endAt: '',
      outsideWindowMessageFa: 'در حال حاضر امکان ثبت یا پیگیری مجوز دوره کارآموزی وجود ندارد.',
    },
    reviewStages: Object.fromEntries(
      INTERNSHIP_REVIEW_STAGE_KEYS.map((k) => [
        k,
        {
          enabled: true,
          disabledMessageFa: '',
          useWindow: false,
          startAt: '',
          endAt: '',
          outsideWindowMessageFa: '',
        } satisfies InternshipReviewStageGate,
      ]),
    ) as InternshipFlowRuntimePolicy['reviewStages'],
  };
}

function FlowPolicyEditor({
  policy,
  onChange,
}: {
  policy: InternshipFlowRuntimePolicy;
  onChange: (p: InternshipFlowRuntimePolicy) => void;
}) {
  const a = policy.availability ?? defaultPolicy().availability!;
  const avErr = a.useWindow ? policyWindowRangeErrorFa(a.startAt, a.endAt, 'بازهٔ فعال بودن') : null;

  const setGate = (key: InternshipReviewStageKey, gate: InternshipReviewStageGate) => {
    onChange({
      ...policy,
      reviewStages: { ...(policy.reviewStages ?? {}), [key]: gate },
    });
  };

  return (
    <Stack spacing={3}>
      <Stack spacing={1.25}>
        <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
          بازهٔ فعال بودن برای ذی‌نفعان
        </Typography>
        <FormControlLabel
          control={
            <Switch
              checked={a.useWindow === true}
              onChange={(e) => onChange({ ...policy, availability: { ...a, useWindow: e.target.checked } })}
            />
          }
          label="محدود کردن به بازهٔ زمانی"
        />
        {a.useWindow ? (
          <Stack spacing={2}>
            <PolicyJalaliDateTimeField
              label="شروع بازه"
              valueIso={a.startAt ?? ''}
              onIsoChange={(iso) => onChange({ ...policy, availability: { ...a, startAt: iso } })}
            />
            <PolicyJalaliDateTimeField
              label="پایان بازه"
              valueIso={a.endAt ?? ''}
              onIsoChange={(iso) => onChange({ ...policy, availability: { ...a, endAt: iso } })}
              error={avErr ?? undefined}
            />
          </Stack>
        ) : null}
        <TextField
          label="پیام خارج از بازه"
          size="small"
          fullWidth
          multiline
          minRows={2}
          value={a.outsideWindowMessageFa ?? ''}
          onChange={(e) => onChange({ ...policy, availability: { ...a, outsideWindowMessageFa: e.target.value } })}
        />
      </Stack>

      <Divider />

      <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
        کارتابل تایید / ثبت (پرسنل و مدیر)
      </Typography>
      {INTERNSHIP_REVIEW_STAGE_KEYS.map((key) => {
        const gate: InternshipReviewStageGate = {
          enabled: true,
          useWindow: false,
          ...(policy.reviewStages?.[key] ?? {}),
        };
        const wErr = gate.useWindow
          ? policyWindowRangeErrorFa(gate.startAt, gate.endAt, INTERNSHIP_REVIEW_STAGE_LABELS[key])
          : null;
        const allIds = REVIEW_STAGE_DECISIONS.map((d) => d.id);
        const unrestricted = !gate.allowedDecisions?.length;
        return (
          <Paper key={key} variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
              {INTERNSHIP_REVIEW_STAGE_LABELS[key]}
            </Typography>
            <Stack spacing={1.25}>
              <FormControlLabel
                control={
                  <Switch
                    checked={gate.enabled !== false}
                    onChange={(e) => setGate(key, { ...gate, enabled: e.target.checked })}
                  />
                }
                label="مجاز بودن اقدام"
              />
              <TextField
                label="پیام غیرفعال بودن"
                size="small"
                fullWidth
                value={gate.disabledMessageFa ?? ''}
                onChange={(e) => setGate(key, { ...gate, disabledMessageFa: e.target.value })}
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={gate.useWindow === true}
                    onChange={(e) => setGate(key, { ...gate, useWindow: e.target.checked })}
                  />
                }
                label="محدودیت بازهٔ زمانی"
              />
              {gate.useWindow ? (
                <>
                  <PolicyJalaliDateTimeField
                    label="شروع"
                    valueIso={gate.startAt ?? ''}
                    onIsoChange={(iso) => setGate(key, { ...gate, startAt: iso })}
                  />
                  <PolicyJalaliDateTimeField
                    label="پایان"
                    valueIso={gate.endAt ?? ''}
                    onIsoChange={(iso) => setGate(key, { ...gate, endAt: iso })}
                    error={wErr ?? undefined}
                  />
                </>
              ) : null}
              <FormGroup>
                {REVIEW_STAGE_DECISIONS.map((d) => (
                  <FormControlLabel
                    key={d.id}
                    control={
                      <Checkbox
                        size="small"
                        checked={unrestricted || (gate.allowedDecisions ?? []).includes(d.id)}
                        onChange={(e) => {
                          const cur = unrestricted ? [...allIds] : [...(gate.allowedDecisions ?? [])];
                          const set = new Set(cur);
                          if (e.target.checked) set.add(d.id);
                          else set.delete(d.id);
                          const allowed = [...set];
                          setGate(key, {
                            ...gate,
                            allowedDecisions: allowed.length >= allIds.length ? undefined : allowed,
                          });
                        }}
                      />
                    }
                    label={d.label}
                  />
                ))}
              </FormGroup>
            </Stack>
          </Paper>
        );
      })}
    </Stack>
  );
}

export function HqInternshipRuntimePoliciesPage() {
  const theme = useTheme();
  const { canWrite } = useInternshipModuleAccess();
  const canEditRuntime = canWrite('hq_runtime');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveOk, setSaveOk] = useState<string | null>(null);

  const [flows, setFlows] = useState<PublishedFlowSummary[]>([]);
  const [policies, setPolicies] = useState<InternshipRuntimePoliciesDocument>({});
  const [guides, setGuides] = useState<InternshipGuidesDocument>({ guides: [] });
  const [bale, setBale] = useState<InternshipBaleMessageTemplatesDocument>({ templates: {} });
  const [launch, setLaunch] = useState<InternshipLaunchPhasesDocument | null>(null);
  const [impersonation, setImpersonation] = useState<ImpersonationConfigDto>(defaultImpersonation());

  const flowKeys = useMemo(() => {
    const keys = flows.map((f) => f.key).filter(Boolean);
    return keys.length ? keys : [DEFAULT_FLOW_KEY];
  }, [flows]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [flowList, pol, g, b, lp, imp] = await Promise.all([
        fetchInternshipPublishedFlows(),
        fetchInternshipRuntimePolicies(),
        fetchInternshipGuides(),
        fetchInternshipBaleTemplates(),
        fetchInternshipLaunchPhases(),
        getImpersonationConfig().catch(() => defaultImpersonation()),
      ]);
      setFlows(flowList);
      setPolicies(pol);
      setGuides(g);
      setBale(b);
      setLaunch(lp);
      setImpersonation(imp);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در بارگذاری تنظیمات');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSave = async () => {
    if (!canEditRuntime) {
      setError(MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
      return;
    }
    setSaving(true);
    setError(null);
    setSaveOk(null);
    try {
      const [savedPol, savedG, savedB, savedLp, savedImp] = await Promise.all([
        putInternshipRuntimePolicies(policies),
        putInternshipGuides(guides),
        putInternshipBaleTemplates(bale),
        launch ? putInternshipLaunchPhases(launch) : Promise.resolve(launch),
        putImpersonationConfig(impersonation),
      ]);
      setPolicies(savedPol);
      setGuides(savedG);
      setBale(savedB);
      if (savedLp) {
        setLaunch(savedLp);
        if (typeof window !== 'undefined') {
          (window as unknown as { __INTERNSHIP_LAUNCH_CONFIG__?: InternshipLaunchPhasesDocument }).__INTERNSHIP_LAUNCH_CONFIG__ =
            savedLp;
        }
      }
      setImpersonation(savedImp);
      setSaveOk('همهٔ تنظیمات ذخیره شد. فاز لانچ پس از رفرش صفحهٔ اصلی اعمال می‌شود.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ذخیره ناموفق بود');
    } finally {
      setSaving(false);
    }
  };

  const updateGuide = (idx: number, patch: Partial<InternshipGuideItem>) => {
    setGuides({
      guides: guides.guides.map((g, i) => (i === idx ? { ...g, ...patch } : g)),
    });
  };

  const launchPhase = launch?.currentLaunchPhase ?? 'timing_permission';
  const phaseRoles = launch?.launchedRoutesByPhase[launchPhase] ?? {};

  return (
    <Box dir="rtl" sx={HQ_EMBEDDED_PAGE_SX}>
      <Stack sx={HQ_EMBEDDED_STACK_SX}>
        <Paper elevation={0} sx={HQ_EMBEDDED_HERO_SX}>
          <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={2} alignItems={{ md: 'center' }}>
            <Stack gap={0.5} sx={{ minWidth: 0 }}>
              <Stack direction="row" gap={1} alignItems="center">
                <TuneOutlinedIcon color="primary" fontSize="small" />
                <Typography variant="subtitle1" fontWeight={800}>
                  تنظیمات زمان اجرا
                </Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
                سیاست‌های فلو، راهنماها، پیام بله/شاد، فاز لانچ و ورود نمایشی
              </Typography>
            </Stack>
            <Stack direction="row" gap={1} flexWrap="wrap" sx={{ flexShrink: 0 }}>
              <Button size="small" variant="text" onClick={() => navigateLegacyHash('workflows/hq-impersonate')}>
                ورود نمایشی
              </Button>
              <Button size="small" variant="text" onClick={() => navigateLegacyHash('workflows/hq-role-access')}>
                مدیریت دسترسی
              </Button>
              <Button size="small" variant="text" onClick={() => navigateLegacyHash('workflows/hq-reset')}>
                ریست فرایند مجوز
              </Button>
              <Button size="small" variant="outlined" startIcon={<RefreshOutlinedIcon />} disabled={loading} onClick={() => void loadAll()}>
                بارگذاری مجدد
              </Button>
              <Button size="small" variant="contained" startIcon={<SaveOutlinedIcon />} disabled={loading || saving || !canEditRuntime} onClick={() => void handleSave()}>
                {saving ? 'در حال ذخیره…' : 'ذخیره'}
              </Button>
            </Stack>
          </Stack>
        </Paper>

        {loading ? <LinearProgress /> : null}
        {!canEditRuntime ? (
          <Alert severity="info">{MODULE_ACCESS_READ_ONLY_MESSAGE_FA}</Alert>
        ) : null}
        {error ? <Alert severity="error">{error}</Alert> : null}
        {saveOk ? <Alert severity="success" onClose={() => setSaveOk(null)}>{saveOk}</Alert> : null}

        <Box sx={{ pointerEvents: canEditRuntime ? undefined : 'none', opacity: canEditRuntime ? 1 : 0.85 }}>
        {!loading && launch ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center">
                <RocketLaunchOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>فازبندی راه‌اندازی تدریجی (منو و دسترسی‌ها)</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2 }}>
              <Stack spacing={2}>
                <FormControl size="small" sx={{ minWidth: 280 }}>
                  <InputLabel>مرحلهٔ فعلی راه‌اندازی</InputLabel>
                  <Select
                    label="مرحلهٔ فعلی راه‌اندازی"
                    value={launch.currentLaunchPhase}
                    onChange={(e) => setLaunch({ ...launch, currentLaunchPhase: String(e.target.value) })}
                  >
                    {Object.entries(launch.phaseLabels).map(([id, label]) => (
                      <MenuItem key={id} value={id}>
                        {label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl size="small" sx={{ minWidth: 220 }}>
                  <InputLabel>نمایش بخش‌های هنوز فعال‌نشده</InputLabel>
                  <Select
                    label="نمایش بخش‌های هنوز فعال‌نشده"
                    value={launch.unlaunchedNavVisibility}
                    onChange={(e) =>
                      setLaunch({
                        ...launch,
                        unlaunchedNavVisibility: e.target.value as 'dimmed' | 'hidden',
                      })
                    }
                  >
                    <MenuItem value="dimmed">کم‌رنگ در منو (پیش‌فرض)</MenuItem>
                    <MenuItem value="hidden">مخفی از منو</MenuItem>
                  </Select>
                </FormControl>
                <TextField
                  label="متن راهنمای «به‌زودی» برای بخش‌های غیرفعال"
                  size="small"
                  fullWidth
                  value={launch.launchDisabledHint}
                  onChange={(e) => setLaunch({ ...launch, launchDisabledHint: e.target.value })}
                />
                {Object.keys(ROLE_LABELS).map((role) => {
                  const routes = phaseRoles[role] ?? ['dashboard'];
                  const all = KNOWN_ROUTES[role] ?? [];
                  const isFull = routes.includes('*');
                  return (
                    <Paper key={role} variant="outlined" sx={{ p: 1.5 }}>
                      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                        {ROLE_LABELS[role]}
                      </Typography>
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={isFull}
                            onChange={(e) => {
                              const next = { ...launch.launchedRoutesByPhase };
                              const phase = { ...(next[launchPhase] ?? {}) };
                              phase[role] = e.target.checked ? ['*'] : ['dashboard'];
                              next[launchPhase] = phase;
                              setLaunch({ ...launch, launchedRoutesByPhase: next });
                            }}
                          />
                        }
                        label="فعال‌سازی همهٔ بخش‌های منو"
                      />
                      {!isFull ? (
                        <FormGroup sx={{ pl: 1 }}>
                          {all.map((route) => (
                            <FormControlLabel
                              key={route}
                              control={
                                <Checkbox
                                  size="small"
                                  checked={routes.includes(route)}
                                  onChange={(e) => {
                                    const next = { ...launch.launchedRoutesByPhase };
                                    const phase = { ...(next[launchPhase] ?? {}) };
                                    const cur = new Set(phase[role] ?? []);
                                    if (e.target.checked) cur.add(route);
                                    else cur.delete(route);
                                    phase[role] = [...cur];
                                    next[launchPhase] = phase;
                                    setLaunch({ ...launch, launchedRoutesByPhase: next });
                                  }}
                                />
                              }
                              label={
                                <Typography variant="body2" sx={{ lineHeight: 1.5 }}>
                                  {internshipRouteLabelFa(route)}
                                </Typography>
                              }
                            />
                          ))}
                        </FormGroup>
                      ) : null}
                    </Paper>
                  );
                })}
              </Stack>
            </AccordionDetails>
          </Accordion>
        ) : null}

        {!loading ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center">
                <MenuBookOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>راهنماهای نمایشی در صفحات</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2 }}>
              <Stack spacing={2}>
                <Button
                  size="small"
                  variant="outlined"
                  sx={{ alignSelf: 'flex-start' }}
                  onClick={() =>
                    setGuides({
                      guides: [
                        ...guides.guides,
                        {
                          id: `guide_${Date.now()}`,
                          title: 'راهنمای جدید',
                          body: '',
                          severity: 'info',
                          enabled: true,
                          placement: { surface: 'legacy_page', trigger: 'page_top', route: 'dashboard', flowKey: DEFAULT_FLOW_KEY },
                        },
                      ],
                    })
                  }
                >
                  افزودن راهنما
                </Button>
                {guides.guides.map((g, idx) => (
                  <Paper key={g.id} variant="outlined" sx={{ p: 2 }}>
                    <Stack spacing={1}>
                      <FormControlLabel
                        control={<Switch checked={g.enabled} onChange={(e) => updateGuide(idx, { enabled: e.target.checked })} />}
                        label="نمایش برای کاربران"
                      />
                      <TextField label="شناسه راهنما" size="small" value={g.id} onChange={(e) => updateGuide(idx, { id: e.target.value })} />
                      <TextField label="عنوان راهنما" size="small" value={g.title} onChange={(e) => updateGuide(idx, { title: e.target.value })} />
                      <TextField label="متن راهنما" size="small" multiline minRows={3} value={g.body} onChange={(e) => updateGuide(idx, { body: e.target.value })} />
                      <Stack direction="row" gap={1} flexWrap="wrap">
                        <FormControl size="small" sx={{ minWidth: 180 }}>
                          <InputLabel>نقش مخاطب</InputLabel>
                          <Select
                            label="نقش مخاطب"
                            value={g.placement.role ?? ''}
                            onChange={(e) => updateGuide(idx, { placement: { ...g.placement, role: String(e.target.value) } })}
                          >
                            <MenuItem value="">همه نقش‌ها</MenuItem>
                            {Object.entries(ROLE_LABELS).map(([rk, rl]) => (
                              <MenuItem key={rk} value={rk}>
                                {rl}
                              </MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                        <FormControl size="small" sx={{ minWidth: 220 }}>
                          <InputLabel>صفحه نمایش</InputLabel>
                          <Select
                            label="صفحه نمایش"
                            value={g.placement.route ?? 'dashboard'}
                            onChange={(e) => updateGuide(idx, { placement: { ...g.placement, route: String(e.target.value) } })}
                          >
                            {Object.keys(INTERNSHIP_ROUTE_LABELS_FA).map((route) => (
                              <MenuItem key={route} value={route}>
                                {internshipRouteLabelFa(route)}
                              </MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                      </Stack>
                      <Button size="small" color="error" onClick={() => setGuides({ guides: guides.guides.filter((_, i) => i !== idx) })}>
                        حذف راهنما
                      </Button>
                    </Stack>
                  </Paper>
                ))}
              </Stack>
            </AccordionDetails>
          </Accordion>
        ) : null}

        {!loading && bale.labels ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center">
                <SmsOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>متن پیام‌های بله و شاد</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2 }}>
              <Stack spacing={2}>
                {bale.shaadNoteFa ? (
                  <Alert severity="info" variant="outlined">
                    پیام‌های شاد از همین قالب‌ها استفاده می‌کنند.
                  </Alert>
                ) : null}
                {Object.keys(bale.labels).map((key) => (
                  <TextField
                    key={key}
                    label={bale.labels![key]}
                    value={bale.templates[key] ?? ''}
                    onChange={(e) => setBale({ ...bale, templates: { ...bale.templates, [key]: e.target.value } })}
                    fullWidth
                    multiline
                    minRows={3}
                    helperText="می‌توانید از متغیرهای {{schoolName}}، {{caseTitle}}، {{trackingCode}} و {{courseLabel}} استفاده کنید."
                  />
                ))}
              </Stack>
            </AccordionDetails>
          </Accordion>
        ) : null}

        {!loading ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center">
                <VisibilityOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>ورود نمایشی برای تست (پایلوت)</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2 }}>
              <Stack spacing={2}>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
                  با فعال‌کردن این قابلیت، مدیر اپ می‌تواند برای تست، به‌جای کاربر دیگر وارد سامانه شود.
                </Typography>
                <Stack direction="row" gap={2} flexWrap="wrap" alignItems="center">
                  <FormControlLabel
                    control={
                      <Switch
                        checked={impersonation.enabled}
                        onChange={(e) => setImpersonation({ ...impersonation, enabled: e.target.checked })}
                      />
                    }
                    label="فعال بودن ورود نمایشی"
                  />
                  <TextField
                    label="مدت اعتبار نشست (دقیقه)"
                    type="number"
                    size="small"
                    value={impersonation.ttlMinutes}
                    onChange={(e) => setImpersonation({ ...impersonation, ttlMinutes: Number(e.target.value) || 60 })}
                    sx={{ width: 200 }}
                  />
                </Stack>
                <TextField
                  label="نقش‌های مجاز برای شروع ورود نمایشی (هر خط یک مورد)"
                  size="small"
                  multiline
                  minRows={3}
                  fullWidth
                  value={(impersonation.allowedActorRoleBranches || []).join('\n')}
                  onChange={(e) =>
                    setImpersonation({
                      ...impersonation,
                      allowedActorRoleBranches: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                    })
                  }
                  helperText="معمولاً مدیر اپ و نقش‌های ستادی. این مقادیر فنی هستند و توسط پشتیبانی تنظیم می‌شوند."
                  inputProps={{ dir: 'ltr', style: { fontFamily: 'monospace', fontSize: '0.82rem' } }}
                />
              </Stack>
            </AccordionDetails>
          </Accordion>
        ) : null}

        {!loading
          ? flowKeys.map((fk) => {
              const meta = flows.find((f) => f.key === fk);
              const pol = policies[fk] ?? defaultPolicy();
              const flowTitle = meta?.name || 'سیاست‌های گردش‌کار مجوز دوره';
              return (
                <Accordion
                  key={fk}
                  disableGutters
                  sx={HQ_ACCORDION_SX}
                >
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography fontWeight={900}>{flowTitle}</Typography>
                  </AccordionSummary>
                  <AccordionDetails sx={{ p: 2, bgcolor: alpha(theme.palette.primary.main, 0.02) }}>
                    <FlowPolicyEditor
                      policy={pol}
                      onChange={(next) => setPolicies({ ...policies, [fk]: next })}
                    />
                  </AccordionDetails>
                </Accordion>
              );
            })
          : null}
        </Box>
      </Stack>
    </Box>
  );
}
