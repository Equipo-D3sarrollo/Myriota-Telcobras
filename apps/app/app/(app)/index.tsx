import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { Card, Magnitud, Pendiente } from '../../components/panel';
import { radius, space, useModo, useTheme, type Theme } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { apiDispositivos, apiLecturas, apiProximaPasada, type Dispositivo, type Lectura } from '../../services/dispositivos';
import { frescura, haceCuanto, type Frescura } from '../../services/frescura';
import { enCuanto, type Pasada } from '../../services/pasadas';

// El estado se dice con icono y texto, no solo con color.
const ESTADO: Record<Frescura, { texto: string; icono: keyof typeof Feather.glyphMap }> = {
  live: { texto: 'Al día', icono: 'check-circle' },
  idle: { texto: 'Con retraso', icono: 'clock' },
  stale: { texto: 'Desactualizado', icono: 'alert-triangle' },
  unknown: { texto: 'Sin hora confiable', icono: 'help-circle' },
};

function colorEstado(t: Theme, f: Frescura): string {
  return f === 'live' ? t.success : f === 'idle' ? t.warning : f === 'stale' ? t.danger : t.textMuted;
}

function BotonIcono({ icono, etiqueta, onPress }: { icono: keyof typeof Feather.glyphMap; etiqueta: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [s.boton, { backgroundColor: t.surfaceMuted, borderColor: t.border, opacity: pressed ? 0.6 : 1 }]}
    >
      <Feather name={icono} size={20} color={t.text} />
    </Pressable>
  );
}

function Barra({ wide, pasada }: { wide: boolean; pasada: Pasada | null }) {
  const t = useTheme();
  const { signOut } = useAuth();
  const { setModo } = useModo();
  const oscuro = t.bg === '#0A0F1C';
  return (
    <View style={[s.barra, { backgroundColor: t.surface, borderColor: t.border }]}>
      <View style={[s.logo, { backgroundColor: t.primary }]}>
        <Feather name="radio" size={20} color={t.onPrimary} />
      </View>
      <Text accessibilityRole="header" style={[s.marca, { color: t.text }]}>Myriota</Text>
      <View style={{ flex: 1 }} />
      {wide && <VentanaSatelite pasada={pasada} />}
      <BotonIcono
        icono={oscuro ? 'sun' : 'moon'}
        etiqueta={oscuro ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
        onPress={() => setModo(oscuro ? 'light' : 'dark')}
      />
      <BotonIcono icono="log-out" etiqueta="Cerrar sesión" onPress={() => void signOut()} />
    </View>
  );
}

// Ventana de satélite (Access Times de Myriota). Una ventana no garantiza que el equipo envíe en ese
// momento, por eso el rótulo dice "ventana" y no "llegada del dato".
function VentanaSatelite({ pasada }: { pasada: Pasada | null }) {
  const t = useTheme();
  const hora = pasada
    ? new Date(pasada.inicio).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
    : null;
  return (
    <View
      accessible
      accessibilityLabel={pasada ? `Próxima ventana de satélite ${enCuanto(pasada)}, a las ${hora}` : 'Próxima ventana de satélite: sin datos'}
      style={[s.ventana, { backgroundColor: t.surfaceMuted, borderColor: t.border }]}
    >
      <Feather name="radio" size={20} color={t.primary} />
      <View>
        <Text style={[s.nota, { color: t.textMuted }]}>Próxima ventana de satélite</Text>
        <Text style={[s.nota, { color: t.text, fontWeight: '700' }]}>
          {pasada ? `${enCuanto(pasada)} · ${hora}` : 'Sin datos aún'}
        </Text>
      </View>
    </View>
  );
}

function Actividad({ lecturas }: { lecturas: Lectura[] | null }) {
  const t = useTheme();
  return (
    <Card titulo="Actividad reciente">
      {lecturas === null && <ActivityIndicator color={t.primary} />}
      {lecturas?.map((l) => (
        <View key={l.horaDispositivo} style={[s.fila, s.actividad, { borderColor: t.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={[s.nota, { color: t.text, fontWeight: '600' }]}>Mensaje recibido</Text>
            <Text style={[s.nota, { color: t.textMuted }]}>
              {l.temperaturaC.toFixed(1)} °C · medido {haceCuanto(l.horaDispositivo)}
            </Text>
          </View>
          <View style={[s.punto, { backgroundColor: t.primary }]} />
        </View>
      ))}
    </Card>
  );
}

export default function HomeScreen() {
  const t = useTheme();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const wide = width >= 900;

  const [lista, setLista] = useState<Dispositivo[] | null>(null);
  const [lecturas, setLecturas] = useState<Lectura[] | null>(null);
  const [pasada, setPasada] = useState<Pasada | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recargando, setRecargando] = useState(false);

  const cargar = useCallback(async () => {
    // Las pasadas son un extra: si fallan, el tablero sigue y la tarjeta dice "Sin datos".
    apiProximaPasada().then(setPasada, () => setPasada(null));
    try {
      const ds = await apiDispositivos();
      setLista(ds);
      setError(null);
      // shortcut: un solo dispositivo; con varios sitios habrá selector (y alcance por cliente, S-07).
      setLecturas(ds[0] ? await apiLecturas(ds[0].terminalId) : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los dispositivos.');
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  // Cada 30 s se redibuja "en X min"; al terminar la ventana se pide la siguiente.
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (pasada && ahora > Date.parse(pasada.fin)) apiProximaPasada().then(setPasada, () => setPasada(null));
  }, [ahora, pasada]);
  // Sin dato (falló o no hay ventana en 3 días): reintenta cada 5 min.
  useEffect(() => {
    if (pasada) return;
    const id = setInterval(() => apiProximaPasada().then(setPasada, () => undefined), 5 * 60_000);
    return () => clearInterval(id);
  }, [pasada]);

  const alRecargar = async () => {
    setRecargando(true);
    await cargar();
    setRecargando(false);
  };

  const d = lista?.[0];
  const u = d?.ultima;
  const f = frescura(u?.horaDispositivo ?? null);
  const { texto, icono } = ESTADO[f];
  const viejo = f !== 'live'; // un dato viejo se ve viejo

  const bateria = (
    <Magnitud
      titulo="Batería"
      icono="battery"
      valor={u?.bateriaMv != null ? `${(u.bateriaMv / 1000).toFixed(2)} V` : null}
      nota={u ? `Medido ${haceCuanto(u.horaDispositivo)}` : undefined}
      atenuado={viejo}
    />
  );
  const temperatura = (
    <Magnitud
      titulo="Temperatura"
      icono="thermometer"
      valor={u ? `${u.temperaturaC.toFixed(1)} °C` : null}
      nota={u ? texto : undefined}
      atenuado={viejo}
    />
  );
  const generacion = <Magnitud titulo="Generación actual" icono="sun" valor={null} nota="El equipo aún no envía energía" />;
  const rendimiento = <Magnitud titulo="Rendimiento diario" icono="zap" valor={null} nota="El equipo aún no envía energía" />;
  const historial = (
    <Card titulo="Historial de generación" flex={wide}>
      <Pendiente icono="bar-chart-2" texto="La curva aparecerá cuando el equipo envíe energía." />
    </Card>
  );
  const impacto = (
    <Card titulo="Impacto ecológico">
      <Pendiente icono="feather" texto="Se calcula desde la energía generada. Pendiente de definir el factor de emisión." />
    </Card>
  );
  const estado = u && d && (
    <View style={s.fila}>
      <Feather name={icono} size={18} color={colorEstado(t, f)} />
      <Text style={[s.nota, { color: colorEstado(t, f), fontWeight: '700' }]}>
        {texto} · módulo {d.terminalId}
      </Text>
    </View>
  );

  let cuerpo;
  if (error) {
    cuerpo = (
      <View accessibilityRole="alert" style={[s.aviso, { backgroundColor: t.dangerBg, borderColor: t.danger }]}>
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
  } else if (wide) {
    cuerpo = (
      <View style={s.columnas}>
        <View style={[s.col, { width: 300 }]}>{bateria}{temperatura}{generacion}{rendimiento}</View>
        <View style={[s.col, { flex: 1 }]}>{historial}</View>
        <View style={[s.col, { width: 320 }]}>{impacto}<Actividad lecturas={lecturas} /></View>
      </View>
    );
  } else {
    cuerpo = (
      <View style={s.col}>
        <VentanaSatelite pasada={pasada} />
        {bateria}
        {temperatura}
        <View style={s.fila}>{generacion}{rendimiento}</View>
        {historial}
        <Actividad lecturas={lecturas} />
        {impacto}
      </View>
    );
  }

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: t.bg }]}>
      <Barra wide={wide} pasada={pasada} />
      <ScrollView
        contentContainerStyle={[s.content, wide && { maxWidth: 1280 }]}
        refreshControl={<RefreshControl refreshing={recargando} onRefresh={alRecargar} tintColor={t.primary} />}
      >
        <Text accessibilityRole="header" style={[s.titulo, { color: t.text }]}>
          {wide ? 'Panel de monitoreo' : `Hola, ${user?.name}`}
        </Text>
        {estado}
        {cuerpo}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  barra: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm, borderBottomWidth: 1 },
  logo: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  marca: { fontSize: 20, fontWeight: '800' },
  boton: { width: 48, height: 48, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  ventana: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm },
  content: { padding: space.md, gap: space.md, width: '100%', alignSelf: 'center' },
  titulo: { fontSize: 24, fontWeight: '800' },
  columnas: { flexDirection: 'row', gap: space.md, alignItems: 'stretch' },
  col: { gap: space.md },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  nota: { fontSize: 14, lineHeight: 20 },
  actividad: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm },
  punto: { width: 10, height: 10, borderRadius: 5 },
  aviso: { borderWidth: 1, borderRadius: radius.md, padding: space.md },
});
