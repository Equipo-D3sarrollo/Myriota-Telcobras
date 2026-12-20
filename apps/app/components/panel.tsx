import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { radius, space, useTheme, type Theme } from '../constants/theme';
import type { Frescura } from '../services/frescura';

type Icono = keyof typeof Feather.glyphMap;

// El estado se dice con icono y texto, no solo con color.
export const ESTADO: Record<Frescura, { texto: string; icono: Icono }> = {
  live: { texto: 'Al día', icono: 'check-circle' },
  idle: { texto: 'Con retraso', icono: 'clock' },
  stale: { texto: 'Desactualizado', icono: 'alert-triangle' },
  unknown: { texto: 'Sin hora confiable', icono: 'help-circle' },
};

export function colorEstado(t: Theme, f: Frescura): string {
  return f === 'live' ? t.success : f === 'idle' ? t.warning : f === 'stale' ? t.danger : t.textMuted;
}

/** Tarjeta plana con borde fino (estilo Sala de control). */
export function Card({ titulo, subtitulo, derecha, children, style }: {
  titulo?: string; subtitulo?: string; derecha?: ReactNode; children: ReactNode; style?: object;
}) {
  const t = useTheme();
  return (
    <View style={[s.card, { backgroundColor: t.surface, borderColor: t.bordeTarjeta, boxShadow: t.sombraSuave }, style]}>
      {titulo ? (
        <View style={s.encabezado}>
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={[s.titulo, { color: t.text }]}>{titulo}</Text>
            {subtitulo ? <Text style={[s.nota, { color: t.textMuted }]}>{subtitulo}</Text> : null}
          </View>
          {derecha}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Etiqueta pequeña con punto o icono; el estado se dice con texto, no solo con color. */
export function Chip({ texto, color, icono }: { texto: string; color: string; icono?: Icono }) {
  const t = useTheme();
  return (
    <View style={[s.chip, { backgroundColor: t.acento }]}>
      {icono ? <Feather name={icono} size={13} color={color} /> : <View style={[s.punto, { backgroundColor: color }]} />}
      <Text style={[s.chipTexto, { color: t.text }]}>{texto}</Text>
    </View>
  );
}

/** Tarjeta de una magnitud: icono, valor grande con unidad y nota. `valor` null = sin dato, nunca un cero inventado. */
export function Magnitud({ titulo, icono, valor, unidad, nota, chip, atenuado }: {
  titulo: string; icono: Icono; valor: string | null; unidad?: string; nota?: string; chip?: ReactNode; atenuado?: boolean;
}) {
  const t = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${titulo}: ${valor === null ? 'sin datos' : `${valor} ${unidad ?? ''}`}${nota ? `, ${nota}` : ''}`}
      style={[s.card, s.magnitud, { backgroundColor: t.surface, borderColor: t.bordeTarjeta, boxShadow: t.sombraSuave }]}
    >
      <View style={s.fila}>
        <View style={[s.iconoCaja, { backgroundColor: t.acento }]}>
          <Feather name={icono} size={20} color={t.brand} />
        </View>
        <Text style={[s.nota, { color: t.text, fontWeight: '600' }]}>{titulo}</Text>
      </View>
      <View style={s.valorFila}>
        <Text style={[s.valor, { color: valor === null || atenuado ? t.textMuted : t.text }]}>{valor ?? 'Sin datos'}</Text>
        {valor !== null && unidad ? <Text style={[s.unidad, { color: t.textMuted }]}>{unidad}</Text> : null}
      </View>
      {chip}
      {nota ? <Text style={[s.nota, { color: t.textMuted }]}>{nota}</Text> : null}
    </View>
  );
}

/** Espacio reservado para algo que el equipo todavía no envía. Dice la verdad: no hay dato. */
export function Pendiente({ icono, texto }: { icono: Icono; texto: string }) {
  const t = useTheme();
  return (
    <View style={[s.pendiente, { backgroundColor: t.acento }]}>
      <Feather name={icono} size={24} color={t.brand} />
      <Text style={[s.nota, { color: t.textMuted, textAlign: 'center' }]}>{texto}</Text>
    </View>
  );
}

/** Opción elegible (radio o casilla). La selección se dice con icono y estado accesible, no solo con color. */
export function Opcion({ texto, nota, elegida, multiple, onPress }: {
  texto: string; nota?: string; elegida: boolean; multiple?: boolean; onPress: () => void;
}) {
  const t = useTheme();
  const icono: Icono = multiple ? (elegida ? 'check-square' : 'square') : elegida ? 'check-circle' : 'circle';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: elegida }}
      aria-checked={elegida}
      accessibilityLabel={nota ? `${texto}. ${nota}` : texto}
      style={({ pressed }) => [
        s.opcion,
        { backgroundColor: elegida ? t.acento : t.lienzo, borderColor: elegida ? t.primary : t.border, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Feather name={icono} size={20} color={elegida ? t.primary : t.textMuted} />
      <View style={{ flex: 1 }}>
        <Text style={[s.opcionTexto, { color: t.text }]}>{texto}</Text>
        {nota ? <Text style={[s.nota, { color: t.textMuted, fontSize: 13, lineHeight: 18 }]}>{nota}</Text> : null}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  iconoCaja: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  opcion: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.sm + 4, borderRadius: radius.lg, borderWidth: 1, paddingHorizontal: space.md, paddingVertical: space.sm },
  opcionTexto: { fontSize: 15, fontWeight: '600' },
  card: { borderWidth: 1, borderRadius: radius.xl, padding: space.lg - 4, gap: space.sm + 4 },
  magnitud: { flex: 1, minWidth: 200 },
  encabezado: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  titulo: { fontSize: 18, fontWeight: '700' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  valorFila: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs + 2 },
  valor: { fontSize: 40, fontWeight: '800' },
  unidad: { fontSize: 18, fontWeight: '600' },
  nota: { fontSize: 14, lineHeight: 20 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, alignSelf: 'flex-start', paddingHorizontal: space.sm + 4, paddingVertical: space.xs + 1, borderRadius: 4 },
  chipTexto: { fontSize: 13, fontWeight: '600' },
  punto: { width: 8, height: 8, borderRadius: 4 },
  pendiente: {
    flex: 1, minHeight: 120, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center',
    gap: space.sm, padding: space.md,
  },
});
