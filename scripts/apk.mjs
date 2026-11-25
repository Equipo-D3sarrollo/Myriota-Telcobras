// Genera la APK de Android en una sola orden: npm run apk [-- --api http://IP:4000]
// Compila en una copia con ruta corta (C:\sol): con la ruta del proyecto, el código C++ de algunas
// librerías pasa de 260 caracteres y ninja falla. La copia clona ESTA carpeta (no GitHub): solo entra
// lo que tenga commit. Requisitos (una vez): Android SDK en C:\Android, CMake 3.31.6 del SDK y
// LongPathsEnabled=1 en Windows. Ver README, sección 5.2.
// shortcut: solo Windows y solo arm64-v8a, firmada con la clave de depuración; para Play Store se
// necesita una clave propia y compilar todas las arquitecturas.
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const COPIA = 'C:\\sol';
const APP = join(COPIA, 'apps', 'app');
const ANDROID = join(APP, 'android');
const SDK = 'C:/Android';
const CMAKE = 'C:/Android/cmake/3.31.6';

const correr = (cmd, cwd = COPIA, env = {}) =>
  execSync(cmd, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });

/** IP de la red local (192.168.x.x o 10.x.x.x) para que el teléfono llegue a la API del PC. */
function ipLocal() {
  for (const lista of Object.values(networkInterfaces())) {
    for (const i of lista ?? []) {
      if (i.family === 'IPv4' && !i.internal && /^(192\.168\.(?!56\.)|10\.)/.test(i.address)) return i.address;
    }
  }
  return null;
}

const i = process.argv.indexOf('--api');
const ip = ipLocal();
const API = i > 0 ? process.argv[i + 1] : ip && `http://${ip}:4000`;
if (!API || !/^https?:\/\/[^/\s]+$/.test(API)) {
  console.error('Indica la API: npm run apk -- --api http://192.168.1.55:4000 (sin / al final)');
  process.exit(1);
}
if (!existsSync(CMAKE)) {
  console.error(`Falta CMake 3.31.6: sdkmanager "cmake;3.31.6"`);
  process.exit(1);
}

if (execSync('git status --porcelain', { cwd: RAIZ }).toString().trim()) {
  console.warn('Aviso: hay cambios sin commit; la APK no los incluye.');
}

// 1. Copia al día con el último commit de esta carpeta.
if (!existsSync(COPIA)) correr(`git clone "${RAIZ}" ${COPIA}`, RAIZ);
else correr('git pull --ff-only');

// Huella de archivos: si no cambió desde la última APK, se salta el paso (y se conserva la caché de Gradle).
const huellaDe = (...rutas) => createHash('sha256').update(rutas.map((r) => readFileSync(join(COPIA, r))).join('\0')).digest('hex');
const cambio = (nombre, huella) => {
  const marca = join(COPIA, 'node_modules', `.apk-${nombre}`);
  const distinto = !existsSync(marca) || readFileSync(marca, 'utf8') !== huella;
  return { distinto, guardar: () => writeFileSync(marca, huella) };
};

// 2. Dependencias solo si cambió el lockfile.
const deps = cambio('lock', huellaDe('package-lock.json'));
if (deps.distinto) {
  correr('npm ci --no-audit --no-fund');
  deps.guardar();
}

// 3. Proyecto nativo solo si cambió app.json, una dependencia o no existe: prebuild borra android/ y su caché.
const nativo = cambio('nativo', huellaDe('package-lock.json', 'apps/app/app.json', 'apps/app/package.json'));
if (nativo.distinto || !existsSync(ANDROID)) {
  correr('npx expo prebuild -p android --no-install', APP);
  nativo.guardar();
}
writeFileSync(join(ANDROID, 'local.properties'), `sdk.dir=${SDK}\ncmake.dir=${CMAKE}\n`);

// 4. HTTP sin cifrar solo si la API es http:// (pruebas en la red local). Con https:// no se toca.
const manifiesto = join(ANDROID, 'app', 'src', 'main', 'AndroidManifest.xml');
if (API.startsWith('http://')) {
  const xml = readFileSync(manifiesto, 'utf8');
  if (!xml.includes('android:usesCleartextTraffic="true"')) {
    writeFileSync(manifiesto, xml.replace('<application ', '<application android:usesCleartextTraffic="true" '));
  }
}

// 5. Compilar.
console.log(`Compilando APK con la API en ${API}...`);
correr('.\\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a', ANDROID, {
  EXPO_PUBLIC_API_BASE_URL: API,
  NODE_ENV: 'production',
});
console.log(`\nAPK lista: ${join(ANDROID, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk')}`);
