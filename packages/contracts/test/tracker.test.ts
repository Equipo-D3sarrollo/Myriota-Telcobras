import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodificarTracker } from '../src/tracker';

// Mensajes reales del dispositivo 00fabf525b (Device Manager, octubre de 2026).
const AHORA = new Date('2026-11-09T00:00:00Z');
const real = {
  conFix: '0735eee16a847f0402531f63d2ba09cccccccccc',
  calor: '08dc42e26ac68204024c2163d2a00fcccccccccc',
  sinFix: '0481d7e36a0000000081d7e36a6e0acccccccccc',
};

test('mensaje real con GPS (firmware 1.4.1, 15 B + relleno)', () => {
  const r = decodificarTracker(real.conFix, { ahora: AHORA });
  assert.ok(r.ok);
  assert.equal(r.lectura.secuencia, 7);
  assert.equal(r.lectura.temperaturaC, 24.9);
  assert.equal(r.lectura.bateriaMv, null);
  assert.ok(Math.abs(r.lectura.latitud! - 3.384922) < 1e-6);
  assert.ok(Math.abs(r.lectura.longitud! - -76.5255853) < 1e-6);
  assert.equal(r.lectura.horaDispositivo.toISOString(), '2026-10-28T12:44:37.000Z');
});

test('mensaje real al sol: 40 °C', () => {
  const r = decodificarTracker(real.calor, { ahora: AHORA });
  assert.ok(r.ok);
  assert.equal(r.lectura.temperaturaC, 40);
});

test('sin fix GPS: se guarda el mensaje pero sin ubicación', () => {
  const r = decodificarTracker(real.sinFix, { ahora: AHORA });
  assert.ok(r.ok);
  assert.equal(r.lectura.latitud, null);
  assert.equal(r.lectura.longitud, null);
  assert.equal(r.lectura.temperaturaC, 26.7);
});

test('firmware 1.6.0: 17 B con batería', () => {
  // Mismo mensaje con batería 3612 mV (0x0E1C little-endian = 1C0E) y relleno.
  const r = decodificarTracker('0735eee16a847f0402531f63d2ba091c0ecccccc', { ahora: AHORA });
  assert.ok(r.ok);
  assert.equal(r.lectura.bateriaMv, 3612);
});

test('rechazos con motivo', () => {
  const motivo = (h: string) => {
    const r = decodificarTracker(h, { ahora: AHORA });
    return r.ok ? 'ok' : r.motivo;
  };
  assert.equal(motivo('zz'), 'HEX_INVALIDO');
  assert.equal(motivo('0735eee16a'), 'LONGITUD_INESPERADA');
  assert.equal(motivo(real.conFix + 'cc'), 'LONGITUD_INESPERADA');
  assert.equal(motivo('0700000000847f0402531f63d2ba09cccccccccc'), 'HORA_INVALIDA');
  assert.equal(motivo('07ffffff7f847f0402531f63d2ba09cccccccccc'), 'HORA_FUTURA');
  assert.equal(motivo('0735eee16a847f0402531f63d2ff7fcccccccccc'), 'FUERA_DE_RANGO');
});
