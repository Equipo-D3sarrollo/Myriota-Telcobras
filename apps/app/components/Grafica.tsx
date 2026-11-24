import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { space, useTheme } from '../constants/theme';

export interface Punto {
  t: number; // ms epoch
  v: number;
}

const ALTO = 200;
const M = { izq: 36, der: 12, arr: 12, abajo: 24 };

/** Escala "bonita": redondea el rango a múltiplos de 5 con al menos 5 unidades de alto. */
function rango(vals: number[]): [number, number] {
  const min = Math.floor(Math.min(...vals) / 5) * 5;
  const max = Math.max(Math.ceil(Math.max(...vals) / 5) * 5, min + 5);
  return [min, max];
}

const hora = (ms: number, largo: boolean) =>
  new Date(ms).toLocaleString('es-CO', largo ? { day: 'numeric', month: 'short' } : { hour: '2-digit', minute: '2-digit' });

/**
 * Línea con relleno suave. Pocos puntos son normales (4 mensajes al día): se dibujan todos, sin
 * suavizar, para no inventar valores entre medidas. Requiere al menos 2 puntos.
 */
export function Grafica({ puntos, unidad, etiqueta }: { puntos: Punto[]; unidad: string; etiqueta: string }) {
  const t = useTheme();
  const [ancho, setAncho] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  if (puntos.length < 2) return null;

  const [vMin, vMax] = rango(puntos.map((p) => p.v));
  const t0 = puntos[0].t;
  const t1 = puntos[puntos.length - 1].t;
  const w = Math.max(0, ancho - M.izq - M.der);
  const h = ALTO - M.arr - M.abajo;
  const x = (ms: number) => M.izq + (t1 === t0 ? 0 : ((ms - t0) / (t1 - t0)) * w);
  const y = (v: number) => M.arr + h - ((v - vMin) / (vMax - vMin)) * h;
  const linea = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
  const area = `${linea} L${x(t1).toFixed(1)} ${M.arr + h} L${x(t0).toFixed(1)} ${M.arr + h} Z`;
  const lineasY = [vMin, (vMin + vMax) / 2, vMax];
  const largo = t1 - t0 > 2 * 86_400_000;
  const p = sel !== null ? puntos[sel] : null;

  return (
    <View accessible accessibilityLabel={`${etiqueta}: ${puntos.length} lecturas, de ${vMin} a ${vMax} ${unidad}`}>
      <View onLayout={(e) => setAncho(e.nativeEvent.layout.width)} style={{ height: ALTO }}>
        {ancho > 0 && (
          <Svg width={ancho} height={ALTO}>
            <Defs>
              <LinearGradient id="rel" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={t.brand} stopOpacity={0.35} />
                <Stop offset="1" stopColor={t.brand} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {lineasY.map((v) => (
              <Line key={v} x1={M.izq} x2={ancho - M.der} y1={y(v)} y2={y(v)} stroke={t.border} strokeDasharray="4 4" strokeWidth={1} />
            ))}
            <Path d={area} fill="url(#rel)" />
            <Path d={linea} fill="none" stroke={t.brand} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            {puntos.map((q, i) => (
              <Circle
                key={q.t}
                cx={x(q.t)}
                cy={y(q.v)}
                r={sel === i ? 6 : 3.5}
                fill={t.surface}
                stroke={t.brand}
                strokeWidth={2}
                onPress={() => setSel(sel === i ? null : i)}
              />
            ))}
          </Svg>
        )}
        {ancho > 0 &&
          lineasY.map((v) => (
            <Text key={v} style={{ position: 'absolute', left: 0, top: y(v) - 8, width: M.izq - 6, textAlign: 'right', fontSize: 11, color: t.textMuted }}>
              {v}
            </Text>
          ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: M.izq, paddingRight: M.der }}>
        <Text style={{ fontSize: 11, color: t.textMuted }}>{hora(t0, largo)}</Text>
        <Text style={{ fontSize: 11, color: t.textMuted }}>{hora(t1, largo)}</Text>
      </View>
      <Text style={{ fontSize: 13, color: t.textMuted, marginTop: space.sm, minHeight: 20 }}>
        {p ? `${p.v.toFixed(1)} ${unidad} · ${hora(p.t, true)} ${hora(p.t, false)}` : 'Toca un punto para ver el valor.'}
      </Text>
    </View>
  );
}
