import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frescura, haceCuanto } from '../services/frescura';

const AHORA = Date.parse('2026-11-11T12:00:00Z');
const hace = (h: number) => new Date(AHORA - h * 3_600_000).toISOString();

test('frescura por edad: 14 h y 37 h son los límites', () => {
  assert.equal(frescura(hace(1), AHORA), 'live');
  assert.equal(frescura(hace(14), AHORA), 'live');
  assert.equal(frescura(hace(15), AHORA), 'idle');
  assert.equal(frescura(hace(37), AHORA), 'idle');
  assert.equal(frescura(hace(38), AHORA), 'stale');
});

test('sin hora, hora inválida o reloj adelantado: unknown', () => {
  assert.equal(frescura(null, AHORA), 'unknown');
  assert.equal(frescura('basura', AHORA), 'unknown');
  assert.equal(frescura(hace(-2), AHORA), 'unknown');
});

test('texto de hace cuánto', () => {
  assert.equal(haceCuanto(hace(0), AHORA), 'hace menos de 1 min');
  assert.equal(haceCuanto(new Date(AHORA - 5 * 60_000).toISOString(), AHORA), 'hace 5 min');
  assert.equal(haceCuanto(hace(3), AHORA), 'hace 3 h');
  assert.equal(haceCuanto(hace(24 * 14), AHORA), 'hace 14 días');
  assert.equal(haceCuanto(null, AHORA), 'sin hora confiable');
});
