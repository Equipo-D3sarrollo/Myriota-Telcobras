import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { radius, space, useTheme } from '../constants/theme';

type Icono = keyof typeof Feather.glyphMap;

export function Card({ titulo, children, flex }: { titulo?: string; children: ReactNode; flex?: boolean }) {
  const t = useTheme();
  return (
    <View style={[s.card, { backgroundColor: t.surface, borderColor: t.border }, flex && { flex: 1 }]}>
      {titulo ? (
        <Text accessibilityRole="header" style={[s.titulo, { color: t.text }]}>
          {titulo}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

/** Tarjeta de una magnitud: icono, valor grande y nota. `valor` null = sin dato, nunca un cero inventado. */
export function Magnitud({ titulo, icono, valor, nota, atenuado }: {
  titulo: string; icono: Icono; valor: string | null; nota?: string; atenuado?: boolean;
}) {
  const t = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${titulo}: ${valor ?? 'sin datos'}${nota ? `, ${nota}` : ''}`}
      style={[s.card, s.magnitud, { backgroundColor: t.surface, borderColor: t.border }]}
    >
      <View style={s.fila}>
        <Text style={[s.nota, { color: t.textMuted, flex: 1 }]}>{titulo}</Text>
        <Feather name={icono} size={20} color={t.primary} />
      </View>
      <Text style={[s.valor, { color: valor === null || atenuado ? t.textMuted : t.text }]}>{valor ?? 'Sin datos'}</Text>
      {nota ? <Text style={[s.nota, { color: t.textMuted }]}>{nota}</Text> : null}
    </View>
  );
}

/** Espacio reservado para algo que el equipo todavía no envía. Dice la verdad: no hay dato. */
export function Pendiente({ icono, texto }: { icono: Icono; texto: string }) {
  const t = useTheme();
  return (
    <View style={[s.pendiente, { backgroundColor: t.surfaceMuted, borderColor: t.border }]}>
      <Feather name={icono} size={24} color={t.textMuted} />
      <Text style={[s.nota, { color: t.textMuted, textAlign: 'center' }]}>{texto}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.md, gap: space.sm },
  magnitud: { flex: 1, minWidth: 140 },
  titulo: { fontSize: 18, fontWeight: '700' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  valor: { fontSize: 32, fontWeight: '800' },
  nota: { fontSize: 14, lineHeight: 20 },
  pendiente: {
    flex: 1, minHeight: 120, borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.md,
  },
});
