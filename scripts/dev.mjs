// Levanta todo el entorno de desarrollo en una sola terminal: npm run dev
// 1) base de datos (docker compose, espera a que esté sana); 2) api, ingest, worker y web.
// Ctrl + C apaga los cuatro procesos. La base queda corriendo (se apaga con: docker compose stop).
import { spawn, spawnSync } from 'node:child_process';

const servicios = [
  ['api', 'dev:api', '\x1b[36m'],
  ['ingest', 'dev:ingest', '\x1b[35m'],
  ['worker', 'dev:worker', '\x1b[33m'],
  ['web', 'web', '\x1b[32m'],
];

console.log('Levantando la base de datos...');
const db = spawnSync('docker', ['compose', 'up', '-d', '--wait', 'db'], { stdio: 'inherit', shell: true });
if (db.status !== 0) {
  console.error('No arrancó la base. ¿Está abierto Docker Desktop?');
  process.exit(1);
}

const hijos = [];
for (const [nombre, script, color] of servicios) {
  const etiqueta = `${color}[${nombre}]\x1b[0m `;
  const p = spawn('npm', ['run', script], { shell: true, env: { ...process.env, FORCE_COLOR: '1' } });
  const prefijar = (datos) => {
    for (const linea of datos.toString().split(/\r?\n/)) if (linea) process.stdout.write(etiqueta + linea + '\n');
  };
  p.stdout.on('data', prefijar);
  p.stderr.on('data', prefijar);
  p.on('exit', (codigo) => process.stdout.write(`${etiqueta}terminó (código ${codigo})\n`));
  hijos.push(p);
}

let cerrando = false;
function apagar() {
  if (cerrando) return;
  cerrando = true;
  console.log('\nApagando...');
  for (const p of hijos) {
    if (p.exitCode !== null) continue;
    // En Windows npm abre subprocesos: hay que matar el árbol completo.
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore' });
    else p.kill('SIGTERM');
  }
  process.exit(0);
}
process.on('SIGINT', apagar);
process.on('SIGTERM', apagar);
