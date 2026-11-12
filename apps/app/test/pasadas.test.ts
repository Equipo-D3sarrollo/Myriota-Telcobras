import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enCuanto } from '../services/pasadas';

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
