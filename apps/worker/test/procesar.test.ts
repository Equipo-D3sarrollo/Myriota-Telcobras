import { test } from 'node:test';
import assert from 'node:assert/strict';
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
