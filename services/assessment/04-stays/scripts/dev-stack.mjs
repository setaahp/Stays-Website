#!/usr/bin/env node

/**

 * Stays assessment — API (:4013) + stays UI (:3024)

 * Workflow instances sync to flow_orchestrator (visible in workspace workflow UI :3020)

 */

import { spawn } from 'node:child_process';

import { dirname, join } from 'node:path';

import { fileURLToPath } from 'node:url';

import { checkStaysPorts, printPortConflictHelp } from './checkPorts.mjs';



const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const mfRoot = join(root, '../../../frontends/assessment/04-mf-stays');



const children = [];



function run(name, cwd, cmd, args) {

  const child = spawn(cmd, args, { cwd, stdio: 'inherit', shell: true });

  child.on('exit', (code) => {

    if (code && code !== 0) {

      console.error(`[stays] ${name} exited with code ${code}`);

      shutdown(code);

    }

  });

  children.push(child);

  return child;

}



function shutdown(code = 0) {

  for (const child of children) {

    try {

      child.kill('SIGTERM');

    } catch {

      /* ignore */

    }

  }

  process.exit(code);

}



const blocked = await checkStaysPorts();

if (blocked.length) {

  printPortConflictHelp(blocked);

  process.exit(1);

}



console.log('[stays] API      → http://127.0.0.1:4013');

console.log('[stays] UI       → http://127.0.0.1:3024/stays/');

console.log('[stays] Workspace → http://127.0.0.1:3020/workflow/ (instances via flow_orchestrator sync)');



run('api', root, 'npm', ['run', 'dev']);

run('mf', mfRoot, 'npm', ['run', 'dev']);



process.on('SIGINT', () => shutdown(0));

process.on('SIGTERM', () => shutdown(0));

