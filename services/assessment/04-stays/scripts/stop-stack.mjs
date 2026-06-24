#!/usr/bin/env node
/**
 * Stop node processes listening on stays dev-stack ports (4013, 3024).
 */
import { execSync } from 'node:child_process';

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

const ports = [4013, 3024];
const killed = new Set();

for (const port of ports) {
  for (const pid of findListeningPids(port)) {
    if (killed.has(pid)) continue;
    try {
      execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' });
      console.log(`[stays] Stopped PID ${pid} (port ${port})`);
      killed.add(pid);
    } catch {
      console.warn(`[stays] Could not stop PID ${pid} on port ${port}`);
    }
  }
}

if (!killed.size) {
  console.log('[stays] No listeners found on ports 4013, 3024.');
} else {
  console.log('[stays] Done. Run npm run dev:stack to start fresh.');
}
