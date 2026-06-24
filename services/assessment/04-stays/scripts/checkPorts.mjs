import net from 'node:net';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const STAYS_PORTS = [
  { port: 4013, label: 'Stays API' },
  { port: 3024, label: 'Stays UI (mf-stays)' },
];

export function portAvailable(port, host = '0.0.0.0') {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => {
      server.close(() => resolve(true));
    });
    server.listen(port, host);
  });
}

function findListeningPids(port) {
  try {
    const out = execSync(`netstat -ano | findstr ":${port} "`, { encoding: 'utf8' });
    const pids = new Set();
    for (const line of out.split(/\r?\n/)) {
      if (!line.includes('LISTENING')) continue;
      const parts = line.trim().split(/\s+/);
      const pid = parts[parts.length - 1];
      if (pid && pid !== '0') pids.add(pid);
    }
    return [...pids];
  } catch {
    return [];
  }
}

export async function checkStaysPorts() {
  const blocked = [];
  for (const { port, label } of STAYS_PORTS) {
    const ok = await portAvailable(port);
    if (!ok) {
      blocked.push({ port, label, pids: findListeningPids(port) });
    }
  }
  return blocked;
}

export function printPortConflictHelp(blocked) {
  console.error('\n[stays] Cannot start dev:stack — port(s) already in use:\n');
  for (const { port, label, pids } of blocked) {
    const pidList = pids.length ? pids.join(', ') : 'unknown';
    console.error(`  • ${port}  ${label}  (PID: ${pidList})`);
  }
  console.error(`
The stays stack may already be running. Try opening:
  http://127.0.0.1:4013/health
  http://127.0.0.1:3024/stays/
  http://127.0.0.1:3020/workflow/ (workspace — filter stays.host.become.v1)

To stop the old stack and start fresh:
  npm run dev:stack:stop
  npm run dev:stack

Or kill manually (PowerShell):
  Stop-Process -Id ${blocked.flatMap((b) => b.pids).filter(Boolean).join(',') || '<PID>'} -Force
`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const blocked = await checkStaysPorts();
  if (blocked.length) {
    printPortConflictHelp(blocked);
    process.exit(1);
  }
  console.log('[stays] Ports 4013, 3024 are available.');
}
