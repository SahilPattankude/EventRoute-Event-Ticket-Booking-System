import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const services = [
  { name: 'backend', cwd: path.join(rootDir, 'backend') },
  { name: 'frontend', cwd: path.join(rootDir, 'frontend') },
];

const children = [];
let shuttingDown = false;

function prefixPipe(stream, label, writer) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      writer.write(`[${label}] ${line}\n`);
    }
  });
  stream.on('end', () => {
    if (buffer) {
      writer.write(`[${label}] ${buffer}\n`);
    }
  });
}

function terminateChild(child) {
  if (!child || child.killed || child.pid === undefined) return;
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
    });
  } else {
    child.kill('SIGTERM');
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    terminateChild(child);
  }
  setTimeout(() => process.exit(exitCode), 250);
}

for (const svc of services) {
  const child = spawn(npmBin, ['run', 'dev'], {
    cwd: svc.cwd,
    shell: process.platform === 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  children.push(child);
  prefixPipe(child.stdout, svc.name, process.stdout);
  prefixPipe(child.stderr, svc.name, process.stderr);

  child.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`[${svc.name}] exited with code ${code ?? 0}`);
      shutdown(code ?? 1);
    }
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
