import ReactDOM from 'react-dom/client';
import '@fontsource/vazirmatn/300.css';
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/500.css';
import '@fontsource/vazirmatn/600.css';
import '@fontsource/vazirmatn/700.css';
import '@fontsource/material-symbols-outlined/400.css';
import InternshipHost from './InternshipHost';
import { INTERNSHIP_BINA_PLATFORM_TITLE_FA } from './config/internshipAppBranding';
import { normalizeInternshipUrl } from './utils/internshipUrl';

normalizeInternshipUrl();
document.title = INTERNSHIP_BINA_PLATFORM_TITLE_FA;

const rootEl = document.getElementById('root')!;

function showFatal(err: unknown) {
  const e = err as { stack?: string; message?: string };
  rootEl.innerHTML =
    '<pre style="white-space:pre-wrap;direction:ltr;text-align:left;padding:16px;font:12px/1.5 monospace;color:#b91c1c;background:#fff">' +
    String((e && (e.stack || e.message)) || err) +
    '</pre>';
  // eslint-disable-next-line no-console
  console.error('[mf-internship fatal]', err);
}

window.addEventListener('error', (ev) => showFatal(ev.error || ev.message));
window.addEventListener('unhandledrejection', (ev) => showFatal(ev.reason));

ReactDOM.createRoot(rootEl).render(<InternshipHost />);
