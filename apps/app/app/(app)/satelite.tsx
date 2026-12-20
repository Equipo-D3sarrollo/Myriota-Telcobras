import { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { Card, Chip, Pendiente } from '../../components/panel';
import { radius, space, useTheme } from '../../constants/theme';
import { duracion, enCuanto, etiquetaDia, horaLocal, type Pasada } from '../../services/pasadas';
import { usePasadas } from '../../services/usePasadas';
import { useAuth } from '../../context/AuthContext';
import SateliteDesktop, { type SateliteDatos } from '../../screens/SateliteScreen';
import { MYRIOTA_MIN_WIDTH, useMyriotaNavigate } from '../../screens/myriota/MyriotaUI';

const CENIT = 90;
const grados = (p: Pasada) => `${p.elevacionGrados.toFixed(0)}°`;

/**
 * Esquema de la pasada visto de lado: cúpula del cielo, tu instalación al centro y una línea hasta la
 * elevación máxima. Solo la elevación y las horas son reales; Myriota no da el azimut ni la trayectoria.
 */
function Trayectoria({ p }: { p: Pasada }) {
  const t = useTheme();
  const W = 320;
  const H = 170;
  const cx = W / 2;
  const base = H - 24;
  const r = 130;
  const ang = (p.elevacionGrados * Math.PI) / 180;
  const sx = cx + r * Math.cos(ang);
  const sy = base - r * Math.sin(ang);
  return (
    <View
      accessible
      accessibilityLabel={`Esquema de la pasada: sube hasta ${grados(p)} sobre el horizonte, de ${horaLocal(p.inicio)} a ${horaLocal(p.fin)}`}
      style={[s.tray, { backgroundColor: t.acento }]}
    >
      <Text style={[s.etiquetaMin, { color: t.primary }]}>ELEVACIÓN DE LA PRÓXIMA PASADA (ESQUEMA)</Text>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Path d={`M${cx - r} ${base} A${r} ${r} 0 0 1 ${cx + r} ${base}`} fill="none" stroke={t.textMuted} strokeOpacity={0.4} strokeDasharray="4 5" />
        <Line x1={cx - r - 8} x2={cx + r + 8} y1={base} y2={base} stroke={t.textMuted} strokeOpacity={0.4} />
        <Path d={`M${cx} ${base} L${cx + r * 0.45} ${base} A${r * 0.45} ${r * 0.45} 0 0 0 ${cx + r * 0.45 * Math.cos(ang)} ${base - r * 0.45 * Math.sin(ang)} Z`} fill={t.brand} fillOpacity={0.18} />
        <Line x1={cx} y1={base} x2={sx} y2={sy} stroke={t.brand} strokeWidth={2} strokeDasharray="5 4" />
        <Circle cx={cx} cy={base} r={5} fill={t.brand} />
        <Circle cx={sx} cy={sy} r={8} fill={t.surface} stroke={t.brand} strokeWidth={2.5} />
      </Svg>
      <View style={s.trayPie}>
        <Text style={[s.mini, { color: t.textMuted }]}>Inicio · {horaLocal(p.inicio)}</Text>
        <Text style={[s.mini, { color: t.textMuted }]}>Tu instalación</Text>
        <Text style={[s.mini, { color: t.textMuted }]}>Fin · {horaLocal(p.fin)}</Text>
      </View>
    </View>
  );
}

/** Arco pequeño: su altura es proporcional a la elevación máxima. */
function Arco({ elevacion, fuerte }: { elevacion: number; fuerte: boolean }) {
  const t = useTheme();
  const alto = 6 + (elevacion / CENIT) * 34;
  return (
    <Svg width={120} height={44} viewBox="0 0 120 44">
      <Path d={`M4 42 Q60 ${42 - alto * 2} 116 42`} fill={t.brand} fillOpacity={fuerte ? 0 : 0.15} stroke={t.brand} strokeOpacity={fuerte ? 1 : 0.45} strokeWidth={2} />
    </Svg>
  );
}

function TarjetaPase({ p, n, proximo, mayor }: { p: Pasada; n: number; proximo: boolean; mayor: boolean }) {
  const t = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`Pase ${n}: ${horaLocal(p.inicio)} a ${horaLocal(p.fin)}, duración ${duracion(p)}, elevación ${grados(p)}${proximo ? ', próximo' : ''}${mayor ? ', mayor elevación del día' : ''}`}
      style={[
        s.pase,
        { backgroundColor: t.surface, borderColor: proximo ? t.brand : t.bordeTarjeta, boxShadow: t.sombraSuave },
      ]}
    >
      <View style={s.fila}>
        <Text style={[s.etiquetaMin, { color: proximo ? t.primary : t.textMuted, flex: 1 }]}>PASE {String(n).padStart(2, '0')}</Text>
        {mayor && <Chip texto="Mayor elevación" color={t.brand} />}
      </View>
      <View style={[s.fila, { alignItems: 'flex-end' }]}>
        <Text style={[s.horas, { color: t.text, flex: 1 }]}>
          {horaLocal(p.inicio)} – {horaLocal(p.fin)}
        </Text>
        <Arco elevacion={p.elevacionGrados} fuerte={proximo} />
      </View>
      <View style={[s.fila, s.pie, { borderColor: t.border }]}>
        <View style={{ flex: 1 }}>
          <Text style={[s.mini, { color: t.textMuted }]}>Duración</Text>
          <Text style={[s.dato, { color: t.text }]}>{duracion(p)} min</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.mini, { color: t.textMuted }]}>Elevación</Text>
          <Text style={[s.dato, { color: t.text }]}>{grados(p)}</Text>
        </View>
        <Text style={[s.mini, { color: proximo ? t.primary : t.textMuted, fontWeight: '600' }]}>
          {proximo ? 'Próximo pase' : 'Programado'}
        </Text>
      </View>
    </View>
  );
}

/** Fila compacta para los días siguientes. */
function Fila({ p }: { p: Pasada }) {
  const t = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${horaLocal(p.inicio)} a ${horaLocal(p.fin)}, duración ${duracion(p)}, elevación ${grados(p)}`}
      style={[s.fila, s.filaLista, { borderColor: t.border }]}
    >
      <Text style={[s.dato, { color: t.text, flex: 1 }]}>
        {horaLocal(p.inicio)} – {horaLocal(p.fin)}
      </Text>
      <Text style={[s.nota, { color: t.textMuted, width: 72 }]}>{duracion(p)}</Text>
      <View style={s.elev}>
        <Text style={[s.nota, { color: t.text, fontWeight: '700' }]}>{grados(p)}</Text>
        <View style={[s.pista, { backgroundColor: t.acento }]}>
          <View style={[s.barra, { width: `${(p.elevacionGrados / CENIT) * 100}%`, backgroundColor: t.brand }]} />
        </View>
      </View>
    </View>
  );
}

export default function SateliteScreen() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const { pasadas, error, recargar, ahora } = usePasadas();
  const [recargando, setRecargando] = useState(false);
  const { user } = useAuth();
  const navegar = useMyriotaNavigate();

  const alRecargar = async () => {
    setRecargando(true);
    await recargar();
    setRecargando(false);
  };

  const prox = pasadas?.[0];
  const enCurso = prox ? Date.parse(prox.inicio) <= ahora : false;
  const hoy = (pasadas ?? []).filter((p) => etiquetaDia(p.inicio, ahora) === 'Hoy');
  const maxHoy = Math.max(...hoy.map((p) => p.elevacionGrados));

  // Días siguientes agrupados, en orden.
  const grupos: { dia: string; items: Pasada[] }[] = [];
  for (const p of pasadas ?? []) {
    const dia = etiquetaDia(p.inicio, ahora);
    if (dia === 'Hoy') continue;
    const g = grupos.at(-1);
    if (g?.dia === dia) g.items.push(p);
    else grupos.push({ dia, items: [p] });
  }

  // Escritorio ancho: diseño de Figma con los mismos datos. Más angosto: la pantalla adaptable de abajo.
  if (width >= MYRIOTA_MIN_WIDTH) {
    const partes = (iso: string) => {
      const [hm, ...resto] = horaLocal(iso).split(' ');
      return { hm, ampm: resto.join(' ') };
    };
    const datos: SateliteDatos = {
      usuario: user?.name ?? '',
      estado: null,
      ultimaLectura: null,
      hoy: `Hoy · ${new Date(ahora).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })}`,
      proxima: prox
        ? {
            enCuanto: enCuanto(prox, ahora),
            hora: horaLocal(prox.inicio),
            ventana: `${horaLocal(prox.inicio)} – ${horaLocal(prox.fin)}`,
            inicio: partes(prox.inicio).hm,
            fin: partes(prox.fin).hm,
            elevacion: prox.elevacionGrados,
            enCurso,
          }
        : null,
      pases: hoy.map((p, i) => ({
        n: `PASE ${String(i + 1).padStart(2, '0')}`,
        rango: `${partes(p.inicio).hm} – ${partes(p.fin).hm}`,
        ampm: partes(p.fin).ampm,
        duracion: `${duracion(p)} min`,
        elevacion: p.elevacionGrados,
        proximo: p === prox,
        mayor: hoy.length > 1 && p.elevacionGrados === maxHoy,
      })),
      cargando: pasadas === null && !error,
      error,
    };
    return <SateliteDesktop datos={datos} onNavigate={navegar} />;
  }

  return (
    <ScrollView
      contentContainerStyle={s.content}
      refreshControl={<RefreshControl refreshing={recargando} onRefresh={alRecargar} tintColor={t.primary} />}
    >
      <Text accessibilityRole="header" style={[s.titulo, { color: t.text }]}>Satélite</Text>

      {error && !pasadas && (
        <View accessibilityRole="alert" style={[s.aviso, { backgroundColor: t.dangerBg, borderColor: t.danger, borderLeftWidth: 4 }]}>
          <Text style={{ color: t.danger, fontSize: 15 }}>{error}</Text>
        </View>
      )}
      {pasadas === null && !error && <ActivityIndicator color={t.primary} size="large" />}
      {pasadas?.length === 0 && (
        <Card>
          <Pendiente icono="radio" texto="Sin ventanas en los próximos 3 días, o el sitio aún no está configurado." />
        </Card>
      )}

      {prox && (
        <Card style={wide ? { flexDirection: 'row', gap: space.lg } : undefined}>
          <View style={{ flex: 1, gap: space.md, justifyContent: 'center' }}>
            <Chip texto={enCurso ? 'Pase en curso' : 'Pase programado'} color={enCurso ? t.success : t.brand} />
            <View style={[s.heroFila, !wide && { flexDirection: 'column', alignItems: 'flex-start' }]}>
              <View style={{ flex: 1 }}>
                <Text style={[s.subtitulo, { color: t.text }]}>Próxima ventana de satélite:</Text>
                <Text style={[s.grande, { color: t.text }]}>{enCuanto(prox, ahora)}</Text>
                <Text style={[s.rango, { color: t.textMuted }]}>
                  {horaLocal(prox.inicio)} – {horaLocal(prox.fin)} · {duracion(prox)} min
                </Text>
              </View>
              <View style={[s.elevMax, wide && { borderLeftWidth: 1, borderColor: t.border, paddingLeft: space.lg }]}>
                <Text style={[s.etiquetaMin, { color: t.textMuted }]}>ELEVACIÓN MÁXIMA</Text>
                <Text style={[s.grande, { color: t.primary }]}>{grados(prox)}</Text>
              </View>
            </View>
            <View
              accessible
              accessibilityLabel={`Elevación ${grados(prox)} de 90 grados posibles`}
              style={{ gap: space.xs }}
            >
              <View style={s.fila}>
                <Text style={[s.mini, { color: t.text, flex: 1 }]}>Altura sobre el horizonte</Text>
                <Text style={[s.mini, { color: t.primary, fontWeight: '700' }]}>{grados(prox)} / 90°</Text>
              </View>
              <View style={[s.pista, { height: 8, backgroundColor: t.acento }]}>
                <View style={[s.barra, { height: 8, width: `${(prox.elevacionGrados / CENIT) * 100}%`, backgroundColor: t.brand }]} />
              </View>
              <View style={s.fila}>
                <Text style={[s.mini, { color: t.textMuted, flex: 1 }]}>Horizonte · 0°</Text>
                <Text style={[s.mini, { color: t.textMuted }]}>Cénit · 90°</Text>
              </View>
            </View>
          </View>
          <View style={wide ? { width: 400 } : undefined}>
            <Trayectoria p={prox} />
          </View>
        </Card>
      )}

      {pasadas && pasadas.length > 0 && (
        <>
          <View style={s.fila}>
            <Text accessibilityRole="header" style={[s.seccion, { color: t.text, flex: 1 }]}>Pases de hoy</Text>
            <Text style={[s.mini, { color: t.textMuted }]}>Hora local</Text>
          </View>
          {hoy.length === 0 ? (
            <Card>
              <Pendiente icono="moon" texto="No quedan ventanas hoy. Las próximas están abajo." />
            </Card>
          ) : (
            <View style={s.grid}>
              {hoy.map((p, i) => (
                <TarjetaPase key={p.inicio} p={p} n={i + 1} proximo={p === prox} mayor={hoy.length > 1 && p.elevacionGrados === maxHoy} />
              ))}
            </View>
          )}
          <Text style={[s.mini, { color: t.textMuted }]}>
            Una ventana no garantiza que el equipo envíe en ese momento; el mensaje puede tardar de 1 a 5 horas en llegar.
          </Text>
        </>
      )}

      {grupos.map((g) => (
        <Card key={g.dia} titulo={g.dia[0].toUpperCase() + g.dia.slice(1)}>
          {g.items.map((p) => (
            <Fila key={p.inicio} p={p} />
          ))}
        </Card>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { padding: space.md, paddingTop: 0, gap: space.lg - 4, width: '100%', maxWidth: 1180, alignSelf: 'center', paddingBottom: space.xl },
  titulo: { fontSize: 32, fontWeight: '800' },
  seccion: { fontSize: 20, fontWeight: '700' },
  subtitulo: { fontSize: 20, fontWeight: '600' },
  grande: { fontSize: 44, fontWeight: '800' },
  rango: { fontSize: 18 },
  heroFila: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  elevMax: { gap: space.xs },
  etiquetaMin: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  mini: { fontSize: 12, lineHeight: 16 },
  nota: { fontSize: 14, lineHeight: 20 },
  dato: { fontSize: 16, fontWeight: '700' },
  horas: { fontSize: 24, fontWeight: '800' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  pase: { flex: 1, minWidth: 280, borderWidth: 1.5, borderRadius: radius.xl, padding: space.md + 4, gap: space.md },
  pie: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm + 4 },
  tray: { borderRadius: radius.lg, padding: space.md, gap: space.sm },
  trayPie: { flexDirection: 'row', justifyContent: 'space-between' },
  filaLista: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm, minHeight: 44 },
  elev: { width: 96, gap: space.xs, alignItems: 'flex-end' },
  pista: { width: '100%', height: 6, borderRadius: 4, overflow: 'hidden' },
  barra: { height: 6, borderRadius: 4 },
  aviso: { borderWidth: 1, borderRadius: radius.md, padding: space.md },
});
