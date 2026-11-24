import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duracion, enCuanto, etiquetaDia } from '../services/pasadas';

const ahora = Date.parse('2026-11-11T15:00:00Z');
const en = (min: number, dur = 5) => ({
  inicio: new Date(ahora + min * 60_000).toISOString(),
  fin: new Date(ahora + (min + dur) * 60_000).toISOString(),
  elevacionGrados: 40,
});

test('enCuanto: minutos, horas y ahora', () => {
  assert.equal(enCuanto(en(35), ahora), 'en 35 min');
  assert.equal(enCuanto(en(130), ahora), 'en 2 h 10 min');
  assert.equal(enCuanto(en(-1), ahora), 'Ahora');
  assert.equal(enCuanto(en(60 * 26), ahora), 'en 1 d 2 h');
});

test('duracion en mm:ss como Device Manager', () => {
  assert.equal(duracion(en(0, 8.15)), '08:09');
  assert.equal(duracion({ inicio: '2026-11-11T15:00:00Z', fin: '2026-11-11T15:00:26Z', elevacionGrados: 10 }), '00:26');
});

test('etiquetaDia: hoy, mañana y fecha larga', () => {
  const hoy = new Date(2026, 10, 11, 15, 0).getTime();
  assert.equal(etiquetaDia(new Date(2026, 10, 11, 23, 0).toISOString(), hoy), 'Hoy');
  assert.equal(etiquetaDia(new Date(2026, 10, 12, 1, 0).toISOString(), hoy), 'Mañana');
  assert.match(etiquetaDia(new Date(2026, 10, 14, 9, 0).toISOString(), hoy), /14/);
});
