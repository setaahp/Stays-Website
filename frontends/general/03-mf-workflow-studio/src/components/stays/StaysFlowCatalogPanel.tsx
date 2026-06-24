import {
  Box,
  Button,
  Chip,
  Divider,
  Link,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  AccountTree as FlowIcon,
  Edit as EditIcon,
  OpenInNew as OpenIcon,
  Visibility as ViewIcon,
} from '@mui/icons-material'
import type { FlowSpec } from '../../api'
import { formKeyForWizardStep, STAYS_MF_DEV_URL, STAYS_ROUTER_TASK_KEY } from './staysFormKeys'

export type StaysFlowCatalogDiagram = {
  title?: string
  hostBecome?: {
    masterFlowKey: string
    masterLabel?: string
    entryPath?: string
    routerLabel?: string
    branches?: Array<{
      key: string
      label: string
      childFlowKey: string
      steps?: string[]
    }>
  }
  bookingByOffering?: Array<{ offering: string; label: string; flowKey: string }>
  supportFlows?: Array<{ flowKey: string; label: string }>
}

type Props = {
  diagram: StaysFlowCatalogDiagram
  flows: FlowSpec[]
  onViewFlow: (flowId: string) => void
  onEditFlow: (flowId: string) => void
  onHighlightFlowKey: (flowKey: string) => void
  onOpenFormsSearch: (query: string) => void
  onOpenTasksSearch: (query: string) => void
}

function latestPublished(flows: FlowSpec[], key: string): FlowSpec | undefined {
  return flows
    .filter((f) => f.key === key && f.status === 'PUBLISHED')
    .sort((a, b) => b.version - a.version)[0]
}

function FlowActions({
  flowKey,
  label,
  flows,
  onViewFlow,
  onEditFlow,
  onHighlightFlowKey,
  primary,
}: {
  flowKey: string
  label: string
  flows: FlowSpec[]
  onViewFlow: (id: string) => void
  onEditFlow: (id: string) => void
  onHighlightFlowKey: (key: string) => void
  primary?: boolean
}) {
  const flow = latestPublished(flows, flowKey)
  const missing = !flow

  return (
    <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: 'background.paper' }}>
      <Typography variant="subtitle2" fontWeight={700} gutterBottom>
        {label}
      </Typography>
      <Typography variant="caption" color="text.secondary" display="block" dir="ltr" sx={{ mb: 1 }}>
        {flowKey}
      </Typography>
      {missing && (
        <Chip size="small" color="warning" label="فلو منتشرشده یافت نشد — seed را اجرا کنید" sx={{ mb: 1 }} />
      )}
      <Stack direction="row" flexWrap="wrap" gap={0.5}>
        <Button
          size="small"
          variant={primary ? 'contained' : 'outlined'}
          startIcon={<ViewIcon />}
          disabled={!flow}
          onClick={() => flow && onViewFlow(flow.id)}
        >
          گراف فلو
        </Button>
        <Button
          size="small"
          variant="outlined"
          startIcon={<EditIcon />}
          disabled={!flow}
          onClick={() => flow && onEditFlow(flow.id)}
        >
          ویرایش
        </Button>
        <Button size="small" variant="text" onClick={() => onHighlightFlowKey(flowKey)}>
          در جدول
        </Button>
      </Stack>
    </Paper>
  )
}

export function StaysFlowCatalogPanel({
  diagram,
  flows,
  onViewFlow,
  onEditFlow,
  onHighlightFlowKey,
  onOpenFormsSearch,
  onOpenTasksSearch,
}: Props) {
  const host = diagram.hostBecome
  if (!host) return null

  const mfUrl = host.entryPath
    ? `${STAYS_MF_DEV_URL.replace(/\/$/, '')}${host.entryPath.replace(/^\/stays/, '')}`
    : `${STAYS_MF_DEV_URL}/host/new-listing`

  return (
    <Paper
      elevation={0}
      sx={{ mb: 3, p: 3, border: 1, borderColor: 'divider', borderRadius: 3 }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <FlowIcon color="primary" />
        <Typography variant="h6" fontWeight={700}>
          {diagram.title ?? 'نمودار فلوهای Stays'}
        </Typography>
      </Box>

      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        لینک‌ها به فلو، فرم و تسک واقعی در همین استودیو وصل‌اند — فقط نمایشی نیست.
      </Typography>

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2 }}>
        <FlowActions
          flowKey={host.masterFlowKey}
          label={host.masterLabel ?? 'Become a Host'}
          flows={flows}
          onViewFlow={onViewFlow}
          onEditFlow={onEditFlow}
          onHighlightFlowKey={onHighlightFlowKey}
          primary
        />
        <Paper variant="outlined" sx={{ p: 1.5, flex: 1, borderRadius: 2 }}>
          <Typography variant="subtitle2" fontWeight={700} gutterBottom>
            Router + UI
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={0.5}>
            <Button
              size="small"
              variant="outlined"
              onClick={() => onOpenTasksSearch(STAYS_ROUTER_TASK_KEY)}
            >
              تسک router
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<OpenIcon />}
              component="a"
              href={mfUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              ویزارد mf-stays
            </Button>
            <Button size="small" variant="text" onClick={() => onOpenFormsSearch('stays.listing.offering')}>
              فرم offering
            </Button>
          </Stack>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }} dir="ltr">
            {host.routerLabel} · {STAYS_ROUTER_TASK_KEY}
          </Typography>
        </Paper>
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
          gap: 2,
          mb: 2,
        }}
      >
        {(host.branches ?? []).map((branch) => (
          <Paper key={branch.key} variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <Typography variant="subtitle2" fontWeight={700} gutterBottom>
              شاخه {branch.label}
            </Typography>
            <FlowActions
              flowKey={branch.childFlowKey}
              label={`زیرفلو ${branch.label}`}
              flows={flows}
              onViewFlow={onViewFlow}
              onEditFlow={onEditFlow}
              onHighlightFlowKey={onHighlightFlowKey}
            />
            {branch.steps?.length ? (
              <Box sx={{ mt: 1.5 }}>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.5 }}>
                  گام‌های ویزارد → فرم
                </Typography>
                <Stack direction="row" flexWrap="wrap" gap={0.5}>
                  {branch.steps.map((step) => {
                    const formKey = formKeyForWizardStep(branch.key, step)
                    return (
                      <Tooltip
                        key={step}
                        title={formKey ? `فرم: ${formKey}` : step}
                        arrow
                      >
                        <Chip
                          size="small"
                          label={step}
                          variant="outlined"
                          clickable={Boolean(formKey)}
                          onClick={() => formKey && onOpenFormsSearch(formKey)}
                          sx={{ fontSize: '0.7rem' }}
                        />
                      </Tooltip>
                    )
                  })}
                </Stack>
              </Box>
            ) : null}
          </Paper>
        ))}
      </Box>

      {diagram.bookingByOffering?.length ? (
        <>
          <Divider sx={{ my: 2 }} />
          <Typography variant="subtitle2" fontWeight={600} gutterBottom>
            فلوهای رزرو (چندنقشی)
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 2 }}>
            {diagram.bookingByOffering.map((b) => (
              <FlowActions
                key={b.flowKey}
                flowKey={b.flowKey}
                label={b.label}
                flows={flows}
                onViewFlow={onViewFlow}
                onEditFlow={onEditFlow}
                onHighlightFlowKey={onHighlightFlowKey}
              />
            ))}
          </Stack>
        </>
      ) : null}

      {diagram.supportFlows?.length ? (
        <>
          <Divider sx={{ my: 2 }} />
          <Typography variant="subtitle2" fontWeight={600} gutterBottom>
            سایر فلوها
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={1}>
            {diagram.supportFlows.map((f) => (
              <FlowActions
                key={f.flowKey}
                flowKey={f.flowKey}
                label={f.label}
                flows={flows}
                onViewFlow={onViewFlow}
                onEditFlow={onEditFlow}
                onHighlightFlowKey={onHighlightFlowKey}
              />
            ))}
          </Stack>
        </>
      ) : null}

      <Typography variant="caption" color="text.secondary" sx={{ mt: 2, display: 'block' }}>
        داده از{' '}
        <Link component="button" type="button" onClick={() => onHighlightFlowKey(host.masterFlowKey)}>
          domains.stays.config.flowCatalogDiagram
        </Link>{' '}
        — seed: <code>databases/sandbox-fresh/03-flow-stays-workflow.sql</code>
      </Typography>
    </Paper>
  )
}
