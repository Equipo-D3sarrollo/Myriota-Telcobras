import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Grafica } from '../../components/Grafica';
import { Card, Chip, colorEstado, ESTADO, Magnitud, Pendiente } from '../../components/panel';
import { radius, space, useTheme } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { apiDispositivos, apiLecturas, type Dispositivo, type Lectura } from '../../services/dispositivos';
import { frescura, haceCuanto } from '../../services/frescura';
import { enCuanto, horaLocal } from '../../services/pasadas';
import { usePasadas } from '../../services/usePasadas';
import PanelScreen, { type PanelDatos } from '../../screens/PanelScreen';
import { MYRIOTA_MIN_WIDTH, useMyriotaNavigate } from '../../screens/myriota/MyriotaUI';

const HORA = 3_600_000;
const RANGOS = [
  { id: '24h', etiqueta: '24 h', ms: 24 * HORA },
  { id: '7d', etiqueta: '7 días', ms: 7 * 24 * HORA },
  { id: '30d', etiqueta: '30 días', ms: 30 * 24 * HORA },
] as const;

/** Resumen de la próxima ventana; el detalle vive en la pestaña Satélite. */
function TarjetaVentana() {
  const t = useTheme();
  const router = useRouter();
  const { pasadas, ahora } = usePasadas();
  const p = pasadas?.[0];
  const texto = p ? enCuanto(p, ahora) : 'Sin datos aún';
  return (
    <Pressable
      onPress={() => router.navigate('/satelite')}
      accessibilityRole="link"
      accessibilityLabel={`Siguiente ventana de satélite: ${texto}${p ? `, a las ${horaLocal(p.inicio)}` : ''}. Ver todas`}
      style={({ pressed }) => [
        s.ventana,
        { backgroundColor: t.surface, borderColor: t.bordeTarjeta, boxShadow: t.sombraSuave, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View style={[s.ventanaIcono, { backgroundColor: t.acento }]}>
        <Feather name="radio" size={22} color={t.brand} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[s.etiquetaMin, { color: t.textMuted }]}>SIGUIENTE VENTANA DE SATÉLITE</Text>
        <Text style={[s.destacado, { color: t.text }]}>
          {texto}
          {p ? <Text style={[s.nota, { color: t.textMuted, fontWeight: '400' }]}>  ·  {horaLocal(p.inicio)}</Text> : null}
        </Text>
      </View>
      <Feather name="chevron-right" size={20} color={t.primary} />
    </Pressable>
  );
}

function Actividad({ lecturas }: { lecturas: Lectura[] | null }) {
  const t = useTheme();
  return (
    <Card titulo="Actividad reciente" subtitulo="Últimas comunicaciones del sistema" style={{ flex: 1, minWidth: 280 }}>
      {lecturas === null && <ActivityIndicator color={t.primary} />}
      {lecturas?.length === 0 && <Pendiente icono="inbox" texto="Aún no llegan mensajes." />}
      {lecturas?.slice(0, 5).map((l, i, arr) => (
        <View key={l.horaDispositivo} style={s.linea}>
          <View style={s.eje}>
            <View style={[s.nodo, { backgroundColor: i === 0 ? t.brand : t.acento, borderColor: t.brand }]} />
            {i < arr.length - 1 && <View style={[s.tramo, { backgroundColor: t.border }]} />}
          </View>
          <View style={{ flex: 1, paddingBottom: space.md }}>
            <Text style={[s.nota, { color: t.text, fontWeight: '600' }]}>
              Mensaje recibido: {l.temperaturaC.toFixed(1)} °C
              {l.bateriaMv !== null ? ` · ${(l.bateriaMv / 1000).toFixed(2)} V` : ''}
            </Text>
            <Text style={[s.nota, { color: t.textMuted }]}>
              {new Date(l.horaDispositivo).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              {' · '}hace {haceCuanto(l.horaDispositivo).replace(/^hace /, '')}
            </Text>
          </View>
        </View>
      ))}
    </Card>
  );
}

/** Temperatura de las lecturas guardadas. Cuando el equipo envíe energía, aquí va la generación. */
function Historial({ lecturas }: { lecturas: Lectura[] | null }) {
  const t = useTheme();
  const [rango, setRango] = useState<(typeof RANGOS)[number]>(RANGOS[0]);

  const puntos = useMemo(() => {
    const todos = (lecturas ?? []).map((l) => ({ t: Date.parse(l.horaDispositivo), v: l.temperaturaC })).sort((a, b) => a.t - b.t);
    // La ventana termina en la última lectura, no en "ahora": un dato viejo no deja la gráfica vacía.
    const fin = todos.at(-1)?.t ?? 0;
    return todos.filter((p) => p.t >= fin - rango.ms);
  }, [lecturas, rango]);

  return (
    <Card
      titulo="Historial de temperatura"
      subtitulo={puntos.length ? `Hasta ${new Date(puntos.at(-1)!.t).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Sin lecturas'}
      derecha={
        <View accessibilityRole="radiogroup" style={[s.tabs, { borderBottomColor: t.border }]}>
          {RANGOS.map((r) => (
            <Pressable
              key={r.id}
              onPress={() => setRango(r)}
              accessibilityRole="radio"
              accessibilityState={{ checked: r.id === rango.id }}
              aria-checked={r.id === rango.id}
              style={[s.tab, { borderBottomColor: r.id === rango.id ? t.brand : 'transparent' }]}
            >
              <Text style={{ fontSize: 13, fontWeight: '600', color: r.id === rango.id ? t.text : t.textMuted }}>{r.etiqueta}</Text>
            </Pressable>
          ))}
        </View>
      }
      style={{ flex: 2, minWidth: 320 }}
    >
      {lecturas === null ? (
        <ActivityIndicator color={t.primary} />
      ) : puntos.length < 2 ? (
        <Pendiente icono="trending-up" texto="Se necesitan al menos 2 lecturas en este rango para dibujar la curva." />
      ) : (
        <Grafica puntos={puntos} unidad="°C" etiqueta="Temperatura" />
      )}
    </Card>
  );
}

function Instalacion({ lista }: { lista: Dispositivo[] }) {
  const t = useTheme();
  return (
    <Card titulo="Tu instalación" derecha={<Chip texto={`${lista.length} ${lista.length === 1 ? 'equipo' : 'equipos'}`} color={t.brand} />}>
      {lista.map((d) => {
        const f = frescura(d.ultima.horaDispositivo);
        return (
          <View key={d.terminalId} style={[s.equipo, { borderColor: t.border }]}>
            <View style={[s.ventanaIcono, { backgroundColor: t.acento }]}>
              <Feather name="cpu" size={20} color={t.brand} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.nota, { color: t.text, fontWeight: '700' }]}>Módulo {d.terminalId}</Text>
              <Text style={[s.nota, { color: t.textMuted }]}>Último dato {haceCuanto(d.ultima.horaDispositivo)}</Text>
            </View>
            <Chip texto={ESTADO[f].texto} color={colorEstado(t, f)} icono={ESTADO[f].icono} />
          </View>
        );
      })}
    </Card>
  );
}

/** Panel: resumen. El detalle de satélite y la cuenta tienen su propia pestaña. */
export default function HomeScreen() {
  const t = useTheme();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const wide = width >= 900;

  const [lista, setLista] = useState<Dispositivo[] | null>(null);
  const [lecturas, setLecturas] = useState<Lectura[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recargando, setRecargando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const ds = await apiDispositivos();
      setLista(ds);
      setError(null);
      // shortcut: un solo dispositivo; con varios sitios habrá selector (y alcance por cliente, S-07).
      setLecturas(ds[0] ? await apiLecturas(ds[0].terminalId, 500) : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los dispositivos.');
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const alRecargar = async () => {
    setRecargando(true);
    await cargar();
    setRecargando(false);
  };

  const { pasadas, ahora } = usePasadas();
  const navegar = useMyriotaNavigate();

  const d = lista?.[0];
  const u = d?.ultima;
  const f = frescura(u?.horaDispositivo ?? null);
  const { texto, icono } = ESTADO[f];
  const viejo = f !== 'live'; // un dato viejo se ve viejo

  // Escritorio ancho: diseño de Figma con los mismos datos. Más angosto: la pantalla adaptable de abajo.
  if (width >= MYRIOTA_MIN_WIDTH) {
    const prox = pasadas?.[0];
    const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
    const datos: PanelDatos = {
      usuario: user?.name ?? '',
      estado: u ? { label: texto, color: colorEstado(t, f) } : null,
      ultimaLectura: u ? `Última lectura ${haceCuanto(u.horaDispositivo)}` : null,
      fechaLectura: u ? `Última lectura · ${fecha(u.horaDispositivo)}` : 'Sin lecturas',
      proxima: prox ? { enCuanto: enCuanto(prox, ahora), hora: horaLocal(prox.inicio) } : null,
      temperatura: u ? { valor: u.temperaturaC.toFixed(1), estado: texto, desactualizado: viejo } : null,
      actividad: (lecturas ?? []).map((l) => ({
        titulo: `Mensaje recibido: ${l.temperaturaC.toFixed(1)} °C${l.bateriaMv !== null ? ` · ${(l.bateriaMv / 1000).toFixed(2)} V` : ''}`,
        sub: `Módulo ${d?.terminalId ?? ''} · ${fecha(l.horaDispositivo)}, ${horaLocal(l.horaDispositivo)}`,
      })),
      actividadFecha: lecturas?.[0] ? fecha(lecturas[0].horaDispositivo).toUpperCase() : null,
      equipos: (lista ?? []).map((x) => {
        const fx = frescura(x.ultima.horaDispositivo);
        return { nombre: `Módulo ${x.terminalId}`, id: x.terminalId.toUpperCase(), estado: ESTADO[fx].texto, color: colorEstado(t, fx) };
      }),
      aviso: error,
    };
    return <PanelScreen datos={datos} onNavigate={navegar} />;
  }

  let cuerpo;
  if (error) {
    cuerpo = (
      <View accessibilityRole="alert" style={[s.aviso, { backgroundColor: t.dangerBg, borderColor: t.danger, borderLeftWidth: 4 }]}>
        <Text style={{ color: t.danger, fontSize: 15 }}>{error}</Text>
      </View>
    );
  } else if (lista === null) {
    cuerpo = <ActivityIndicator color={t.primary} size="large" />;
  } else if (lista.length === 0) {
    cuerpo = (
      <Card>
        <Pendiente icono="radio" texto="Aún no hay dispositivos conectados. Cuando llegue el primer mensaje del satélite, aparecerá aquí." />
      </Card>
    );
  } else {
    cuerpo = (
      <>
        <Text accessibilityRole="header" style={[s.seccion, { color: t.text }]}>Tu equipo de un vistazo</Text>
        <View style={s.grid}>
          <Magnitud
            titulo="Batería"
            icono="battery"
            valor={u?.bateriaMv != null ? (u.bateriaMv / 1000).toFixed(2) : null}
            unidad="V"
            nota={u?.bateriaMv != null ? `Medido ${haceCuanto(u.horaDispositivo)}` : 'El equipo no reportó el voltaje'}
            atenuado={viejo}
          />
          <Magnitud
            titulo="Temperatura"
            icono="thermometer"
            valor={u ? u.temperaturaC.toFixed(1) : null}
            unidad="°C"
            chip={<Chip texto={texto} color={colorEstado(t, f)} icono={icono} />}
            nota="Última lectura del sensor"
            atenuado={viejo}
          />
          <Magnitud titulo="Generación actual" icono="sun" valor={null} nota="El equipo aún no envía energía" />
          <Magnitud titulo="Rendimiento diario" icono="zap" valor={null} nota="El equipo aún no envía energía" />
        </View>
        <View style={s.grid}>
          <Historial lecturas={lecturas} />
          <Actividad lecturas={lecturas} />
        </View>
        <Instalacion lista={lista} />
      </>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={s.content}
      refreshControl={<RefreshControl refreshing={recargando} onRefresh={alRecargar} tintColor={t.primary} />}
    >
      <View style={[s.cabecera, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        <View style={{ flex: 1, gap: space.sm }}>
          <Text accessibilityRole="header" style={[s.titulo, { color: t.text }]}>Hola, {user?.name}</Text>
          {u && (
            <View style={s.chips}>
              <Chip texto={texto} color={colorEstado(t, f)} icono={icono} />
              <Chip texto={`Última lectura ${haceCuanto(u.horaDispositivo)}`} color={t.textMuted} />
            </View>
          )}
        </View>
        <View style={wide ? { width: 360 } : undefined}>
          <TarjetaVentana />
        </View>
      </View>
      {cuerpo}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { padding: space.md, paddingTop: 0, gap: space.lg - 4, width: '100%', maxWidth: 1180, alignSelf: 'center', paddingBottom: space.xl },
  cabecera: { gap: space.md },
  titulo: { fontSize: 32, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  seccion: { fontSize: 20, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  ventana: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderRadius: radius.xl, padding: space.md },
  ventanaIcono: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  etiquetaMin: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  destacado: { fontSize: 22, fontWeight: '800' },
  nota: { fontSize: 14, lineHeight: 20 },
  linea: { flexDirection: 'row', gap: space.md },
  eje: { alignItems: 'center', width: 14 },
  nodo: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, marginTop: 4 },
  tramo: { width: 2, flex: 1, marginTop: 2 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1 },
  tab: { minHeight: 48, paddingHorizontal: space.sm + 4, borderBottomWidth: 2, marginBottom: -1, justifyContent: 'center' },
  equipo: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  aviso: { borderWidth: 1, borderRadius: radius.md, padding: space.md },
});
