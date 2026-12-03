import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crc8, decodificarInversor, energiaEntre, esMensajeInversor } from '../src/inversor';
import { decodificarTracker } from '../src/tracker';

// Salida de firmware/inversor-ceiba/prueba_host.c (firmware real compilado en el PC con un inversor
// simulado): 1200 W de FV durante 15 min, 270 W de carga, batería 52 V y SOC 85,6 %.
const DEL_FIRMWARE = 'e1000406126b2c0100b0040e01080278569900c5';
const AHORA = new Date('2026-12-05T00:00:00Z');

/** Cambia bytes de un mensaje y recalcula el CRC. */
function con(hex: string, cambios: Record<number, number>): string {
  const b = Buffer.from(hex, 'hex');
  for (const [pos, v] of Object.entries(cambios)) b[Number(pos)] = v;
  b[19] = crc8(b.subarray(0, 19));
  return b.toString('hex');
}

test('mensaje del firmware: decodifica lo que el firmware midió', () => {
  const r = decodificarInversor(DEL_FIRMWARE, { ahora: AHORA });
  assert.ok(r.ok);
  const l = r.lectura;
  assert.equal(l.secuencia, 0);
  assert.equal(l.horaDispositivo.toISOString(), '2026-12-04T00:15:00.000Z');
  assert.equal(l.energiaFvWh, 300);
  assert.equal(l.contadorReiniciado, true);
  assert.equal(l.muestrasPerdidas, false);
  assert.equal(l.potenciaFvW, 1200);
  assert.equal(l.potenciaCargaW, 270);
  assert.equal(l.voltajeBateriaV, 52);
  assert.equal(l.voltajeSalidaV, 120);
  assert.equal(l.socPct, 86);
  assert.equal(l.modoAlimentacion, 1);
  assert.equal(l.estadoBateria, 3);
  assert.deepEqual(Object.values(l.alarmas!), [false, false, false, false, false, false, false]);
});

test('telemetría sin dato: las medidas salen null, la energía y el estado no', () => {
  const hex = con(DEL_FIRMWARE, { 9: 0xff, 10: 0xff, 11: 0xff, 12: 0xff, 13: 0xff, 14: 0xff, 15: 0xff, 16: 0xff, 17: 0x99 | 0x40 });
  const r = decodificarInversor(hex, { ahora: AHORA });
  assert.ok(r.ok);
  assert.equal(r.lectura.potenciaFvW, null);
  assert.equal(r.lectura.potenciaCargaW, null);
  assert.equal(r.lectura.voltajeBateriaV, null);
  assert.equal(r.lectura.voltajeSalidaV, null);
  assert.equal(r.lectura.socPct, null);
  assert.equal(r.lectura.energiaFvWh, 300);
  assert.equal(r.lectura.modoAlimentacion, 1);
});

test('estado sin dato: modo, batería y alarmas null; alarmas con bits sí se leen', () => {
  const sinEstado = decodificarInversor(con(DEL_FIRMWARE, { 17: 0x3f }), { ahora: AHORA });
  assert.ok(sinEstado.ok);
  assert.equal(sinEstado.lectura.modoAlimentacion, null);
  assert.equal(sinEstado.lectura.estadoBateria, null);
  assert.equal(sinEstado.lectura.alarmas, null);

  const conAlarmas = decodificarInversor(con(DEL_FIRMWARE, { 18: 0x80 | 0x10 | 0x01 }), { ahora: AHORA });
  assert.ok(conAlarmas.ok);
  assert.equal(conAlarmas.lectura.alarmas!.fallaInversor, true);
  assert.equal(conAlarmas.lectura.alarmas!.bateriaBaja, true);
  assert.equal(conAlarmas.lectura.alarmas!.sobrecarga, false);
  assert.equal(conAlarmas.lectura.muestrasPerdidas, true);
});

test('rechazos con motivo: CRC, tipo, longitud, hora y rango', () => {
  const casos: [string, string][] = [
    [DEL_FIRMWARE.slice(0, 38) + '00', 'CRC_INVALIDO'],
    [con(DEL_FIRMWARE, { 0: 0x07 }), 'TIPO_DESCONOCIDO'],
    [DEL_FIRMWARE.slice(0, 30), 'LONGITUD_INESPERADA'],
    ['zz', 'HEX_INVALIDO'],
    [con(DEL_FIRMWARE, { 2: 0, 3: 0, 4: 0, 5: 0 }), 'HORA_INVALIDA'],
    [con(DEL_FIRMWARE, { 5: 0x7f }), 'HORA_FUTURA'],
    [con(DEL_FIRMWARE, { 16: 101 }), 'FUERA_DE_RANGO'],
    [con(DEL_FIRMWARE, { 9: 0x20, 10: 0x4e }), 'FUERA_DE_RANGO'], // 20 000 W
  ];
  for (const [hex, motivo] of casos) {
    const r = decodificarInversor(hex, { ahora: AHORA });
    assert.equal(r.ok, false, hex);
    if (!r.ok) assert.equal(r.motivo, motivo, hex);
  }
});

test('energía entre mensajes: resta, vuelta de 24 bits y reinicio', () => {
  const leer = (hex: string) => {
    const r = decodificarInversor(hex, { ahora: AHORA });
    assert.ok(r.ok);
    return r.lectura;
  };
  const primero = leer(DEL_FIRMWARE);
  const segundo = leer(con(DEL_FIRMWARE, { 1: 1, 6: 0xe8, 7: 0x03, 8: 0, 17: 0x19 })); // 1000 Wh, sin reinicio
  assert.equal(energiaEntre(primero, segundo), 700);
  const cercaDelTope = leer(con(DEL_FIRMWARE, { 6: 0xff, 7: 0xff, 8: 0xff, 17: 0x19 }));
  const pasoElTope = leer(con(DEL_FIRMWARE, { 6: 9, 7: 0, 8: 0, 17: 0x19 }));
  assert.equal(energiaEntre(cercaDelTope, pasoElTope), 10);
  assert.equal(energiaEntre(segundo, primero), null); // primero trae el contador reiniciado
});

test('no se confunde con el tracker de fábrica', () => {
  // Mensajes reales del tracker: ninguno pasa por inversor.
  for (const hex of ['0735eee16a847f0402531f63d2ba09cccccccccc', '0481d7e36a0000000081d7e36a6e0acccccccccc']) {
    assert.equal(esMensajeInversor(hex), false);
  }
  // Un tracker con secuencia 0xE1 tampoco: el CRC no le cuadra y sigue siendo tracker.
  const trackerE1 = 'e135eee16a847f0402531f63d2ba09cccccccccc';
  assert.equal(esMensajeInversor(trackerE1), false);
  assert.ok(decodificarTracker(trackerE1, { ahora: new Date('2026-11-09T00:00:00Z') }).ok);
  assert.equal(esMensajeInversor(DEL_FIRMWARE), true);
});
