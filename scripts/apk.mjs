// Genera la APK de Android en una sola orden: npm run apk [-- --api https://<dominio>] [--ca raiz.crt]
// --ca: solo para pruebas mientras no haya dominio (servidor por IP con TLS_INTERNO="tls internal"). La APK
// confía además en esa raíz de Caddy. Con dominio real (Let's Encrypt) no se usa.
// Firma propia (recomendada para repartir la APK): definir SOLORA_KEYSTORE (ruta del .jks), SOLORA_KEY_ALIAS,
// SOLORA_KEYSTORE_PASS y, si es distinta, SOLORA_KEY_PASS. Sin ellas queda la clave de depuración de este PC,
// y un teléfono no actualiza una APK firmada en otro PC sin desinstalarla antes.
// Compila en una copia con ruta corta (C:\sol): con la ruta del proyecto, el código C++ de algunas
// librerías pasa de 260 caracteres y ninja falla. La copia clona ESTA carpeta (no GitHub): solo entra
// lo que tenga commit. Requisitos (una vez): Android SDK en C:\Android, CMake 3.31.6 del SDK y
// LongPathsEnabled=1 en Windows. Ver README, sección 5.2.
// shortcut: solo Windows y solo arm64-v8a, firmada con la clave de depuración; para Play Store se
// necesita una clave propia y compilar todas las arquitecturas.
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

const arg = (nombre) => {
  const i = process.argv.indexOf(nombre);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const ip = ipLocal();
const API = arg('--api') ?? (ip && `http://${ip}:4000`);
if (!API || !/^https?:\/\/[^/\s]+$/.test(API)) {
  console.error('Indica la API: npm run apk -- --api https://solora.ejemplo.com (sin / al final)');
  process.exit(1);
}
const CA = arg('--ca') && resolve(arg('--ca'));
if (CA && (!existsSync(CA) || !readFileSync(CA, 'utf8').includes('BEGIN CERTIFICATE'))) {
  console.error(`--ca debe ser un certificado PEM (root.crt de Caddy): ${CA}`);
  process.exit(1);
}
if (CA && !API.startsWith('https://')) {
  console.error('--ca solo tiene sentido con una API https://');
  process.exit(1);
}
const FIRMA = process.env.SOLORA_KEYSTORE;
if (FIRMA && (!existsSync(FIRMA) || !process.env.SOLORA_KEY_ALIAS || !process.env.SOLORA_KEYSTORE_PASS)) {
  console.error('Firma propia: SOLORA_KEYSTORE debe existir y hacen falta SOLORA_KEY_ALIAS y SOLORA_KEYSTORE_PASS.');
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

// 4. Seguridad de red. Se rehace en cada compilación: la carpeta android/ se reutiliza entre APK y
// lo de una compilación anterior (HTTP sin cifrar, raíz de pruebas) no debe quedarse en la siguiente.
const manifiesto = join(ANDROID, 'app', 'src', 'main', 'AndroidManifest.xml');
const RES = join(ANDROID, 'app', 'src', 'main', 'res');
let xml = readFileSync(manifiesto, 'utf8')
  .replace(' android:usesCleartextTraffic="true"', '')
  .replace(' android:networkSecurityConfig="@xml/solora_red"', '');
rmSync(join(RES, 'raw', 'solora_ca.pem'), { force: true });
rmSync(join(RES, 'xml', 'solora_red.xml'), { force: true });
// HTTP sin cifrar solo si la API es http:// (pruebas en la red local).
if (API.startsWith('http://')) xml = xml.replace('<application ', '<application android:usesCleartextTraffic="true" ');
// Raíz de Caddy (servidor por IP, sin dominio): además de las del sistema, confiar solo en esa.
if (CA) {
  mkdirSync(join(RES, 'raw'), { recursive: true });
  mkdirSync(join(RES, 'xml'), { recursive: true });
  copyFileSync(CA, join(RES, 'raw', 'solora_ca.pem'));
  writeFileSync(
    join(RES, 'xml', 'solora_red.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false">
    <trust-anchors>
      <certificates src="system" />
      <certificates src="@raw/solora_ca" />
    </trust-anchors>
  </base-config>
</network-security-config>
`,
  );
  xml = xml.replace('<application ', '<application android:networkSecurityConfig="@xml/solora_red" ');
  console.warn('Aviso: APK de PRUEBA con la raíz propia de Caddy. Con dominio real, compilar sin --ca.');
}
writeFileSync(manifiesto, xml);

// 5. Compilar. Gradle no ve EXPO_PUBLIC_API_BASE_URL como entrada: sin borrar el bundle anterior,
// reutiliza el JS de la última APK y la app queda apuntando a la API vieja.
for (const r of ['generated/assets', 'generated/res/createBundleReleaseJsAndAssets', 'intermediates/assets']) {
  rmSync(join(ANDROID, 'app', 'build', r), { recursive: true, force: true });
}
console.log(`Compilando APK con la API en ${API}...`);
correr('.\\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a', ANDROID, {
  EXPO_PUBLIC_API_BASE_URL: API,
  NODE_ENV: 'production',
});
const SALIDA = join(ANDROID, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');

// 6. Firma propia: se vuelve a firmar con apksigner (reemplaza la de depuración). Las claves van por
// variables de entorno (env:), nunca en la línea de órdenes ni en el registro.
if (FIRMA) {
  const herramientas = join(SDK, 'build-tools');
  const ultima = readdirSync(herramientas).sort().at(-1);
  const apksigner = join(herramientas, ultima, process.platform === 'win32' ? 'apksigner.bat' : 'apksigner');
  const clave = process.env.SOLORA_KEY_PASS ? 'env:SOLORA_KEY_PASS' : 'env:SOLORA_KEYSTORE_PASS';
  correr(
    `"${apksigner}" sign --ks "${FIRMA}" --ks-key-alias "${process.env.SOLORA_KEY_ALIAS}" --ks-pass env:SOLORA_KEYSTORE_PASS --key-pass ${clave} "${SALIDA}"`,
    ANDROID,
  );
  correr(`"${apksigner}" verify "${SALIDA}"`, ANDROID);
} else {
  console.warn('Aviso: firmada con la clave de depuración de este PC (ver SOLORA_KEYSTORE al inicio del script).');
}

// 7. Copia con nombre fijo para publicarla en el login de la web (carpeta descargas/ del servidor).
const version = JSON.parse(readFileSync(join(APP, 'app.json'), 'utf8')).expo.version;
mkdirSync(join(RAIZ, 'descargas'), { recursive: true });
copyFileSync(SALIDA, join(RAIZ, 'descargas', 'solora.apk'));
console.log(`\nAPK ${version} lista: ${SALIDA}`);
console.log(`Copia para publicar: ${join(RAIZ, 'descargas', 'solora.apk')}`);
