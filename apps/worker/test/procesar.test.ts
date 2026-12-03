import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crc8 } from '@myriota/contracts';
import { procesarCuerpo } from '../src/procesar';

const HEX_OK = '0735eee16a847f0402531f63d2ba09cccccccccc';
const AHORA = new Date('2026-11-11T00:00:00Z');

const cuerpo = (valores: string[]) =>
  JSON.stringify({
    Id: 'x',
    Data: JSON.stringify({
      Packets: valores.map((Value) => ({ Timestamp: 1794345719, TerminalId: '0000000000', Value })),
    }),
  });

test('mensaje real: una lectura con 24,9 °C', () => {
  const { lecturas, rechazos } = procesarCuerpo(cuerpo([HEX_OK]), AHORA);
  assert.equal(rechazos.length, 0);
  assert.equal(lecturas[0].terminalId, '0000000000');
  assert.equal(lecturas[0].temperaturaC, 24.9);
  assert.equal(lecturas[0].valorHex, HEX_OK);
});

test('un POST con varios paquetes: acepta los buenos y rechaza el malo con motivo', () => {
  const { lecturas, rechazos } = procesarCuerpo(cuerpo([HEX_OK, 'zz', HEX_OK]), AHORA);
  assert.equal(lecturas.length, 2);
  assert.equal(rechazos.length, 1);
  assert.equal(rechazos[0].motivo, 'HEX_INVALIDO');
});

test('cuerpo que no es de Myriota: CUERPO_INVALIDO', () => {
  for (const malo of ['no es json', '{"x":1}', '{"Data":"no es json"}', '{"Data":"{}"}']) {
    const { lecturas, rechazos } = procesarCuerpo(malo, AHORA);
    assert.equal(lecturas.length, 0);
    assert.equal(rechazos[0].motivo, 'CUERPO_INVALIDO');
  }
});

test('mensaje del firmware del inversor: va a lecturasInversor, no al tracker', () => {
  const HEX_INVERSOR = 'e1000406126b2c0100b0040e01080278569900c5';
  const { lecturas, lecturasInversor, rechazos } = procesarCuerpo(
    cuerpo([HEX_INVERSOR, HEX_OK]),
    new Date('2026-12-05T00:00:00Z'),
  );
  assert.equal(rechazos.length, 0);
  assert.equal(lecturas.length, 1);
  assert.equal(lecturasInversor.length, 1);
  assert.equal(lecturasInversor[0].energiaFvWh, 300);
  assert.equal(lecturasInversor[0].potenciaFvW, 1200);
  assert.equal(lecturasInversor[0].valorHex, HEX_INVERSOR);
});

test('mensaje del inversor con un valor imposible: dead letter con motivo', () => {
  // SOC 101 % con CRC recalculado.
  const b = Buffer.from('e1000406126b2c0100b0040e01080278569900c5', 'hex');
  b[16] = 101;
  b[19] = crc8(b.subarray(0, 19));
  const { lecturasInversor, rechazos } = procesarCuerpo(cuerpo([b.toString('hex')]), new Date('2026-12-05T00:00:00Z'));
  assert.equal(lecturasInversor.length, 0);
  assert.equal(rechazos[0].motivo, 'FUERA_DE_RANGO');
});
