import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card, Opcion } from '../../components/panel';
import { PrimaryButton, TextField } from '../../components/ui';
import { space, useTheme } from '../../constants/theme';
import { apiDispositivos, descargarInforme, type Dispositivo } from '../../services/dispositivos';

const DIA_MS = 86_400_000;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Fecha AAAA-MM-DD en Colombia (UTC−5, sin horario de verano), `dias` atrás de hoy. */
const fechaCol = (dias = 0) => new Date(Date.now() - 5 * 3_600_000 - dias * DIA_MS).toISOString().slice(0, 10);

const RAPIDOS = [
  { texto: 'Últimos 7 días', desde: () => fechaCol(6) },
  { texto: 'Últimos 30 días', desde: () => fechaCol(29) },
  { texto: 'Este mes', desde: () => `${fechaCol().slice(0, 8)}01` },
];

/** Informes: descarga en CSV las lecturas de un dispositivo en un rango de días. Los tres roles la usan; cada uno ve solo sus dispositivos. */
export default function InformesScreen() {
  const t = useTheme();
  const [lista, setLista] = useState<Dispositivo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [desde, setDesde] = useState(fechaCol(29));
  const [hasta, setHasta] = useState(fechaCol());
  const [bajando, setBajando] = useState(false);

  useEffect(() => {
    apiDispositivos().then(
      (l) => {
        setLista(l);
        setElegido((e) => e ?? l[0]?.terminalId ?? null);
      },
      (e) => setError(e instanceof Error ? e.message : 'No se pudieron cargar los dispositivos.'),
    );
  }, []);

  const fechasMal = !FECHA.test(desde) || !FECHA.test(hasta);
  const ordenMal = !fechasMal && desde > hasta;

  async function descargar() {
    if (!elegido) return;
    setError(null);
    setBajando(true);
    try {
      await descargarInforme(elegido, desde, hasta);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo descargar el informe.');
    } finally {
      setBajando(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={s.content}>
      <View style={{ gap: space.xs }}>
        <Text accessibilityRole="header" style={[s.titulo, { color: t.text }]}>Informes</Text>
        <Text style={[s.nota, { color: t.textMuted }]}>
          Descarga las lecturas en CSV (se abre en Excel, una columna por dato). Todas las horas van en hora de Colombia.
        </Text>
      </View>

      <Card titulo="1. Dispositivo">
        {lista === null && !error && <ActivityIndicator color={t.primary} />}
        {lista?.length === 0 && <Text style={[s.nota, { color: t.textMuted }]}>No tienes dispositivos asignados. Contacta a tu administrador.</Text>}
        {lista?.map((d) => (
          <Opcion key={d.terminalId} texto={`Módulo ${d.terminalId}`} elegida={elegido === d.terminalId} onPress={() => setElegido(d.terminalId)} />
        ))}
      </Card>

      <Card titulo="2. Rango de días" subtitulo="Máximo 366 días; ambos días se incluyen completos">
        <View style={s.rapidos}>
          {RAPIDOS.map((r) => {
            const d = r.desde();
            return (
              <View key={r.texto} style={{ flexGrow: 1, minWidth: 160 }}>
                <Opcion
                  texto={r.texto}
                  elegida={desde === d && hasta === fechaCol()}
                  onPress={() => {
                    setDesde(d);
                    setHasta(fechaCol());
                  }}
                />
              </View>
            );
          })}
        </View>
        <View style={s.rapidos}>
          <View style={{ flexGrow: 1, minWidth: 160 }}>
            <TextField label="Desde (AAAA-MM-DD)" value={desde} onChangeText={setDesde} autoCapitalize="none" maxLength={10} />
          </View>
          <View style={{ flexGrow: 1, minWidth: 160 }}>
            <TextField
              label="Hasta (AAAA-MM-DD)"
              value={hasta}
              onChangeText={setHasta}
              autoCapitalize="none"
              maxLength={10}
              error={fechasMal ? 'Usa el formato AAAA-MM-DD, por ejemplo 2026-11-18.' : ordenMal ? '"Hasta" no puede ser anterior a "Desde".' : null}
            />
          </View>
        </View>
      </Card>

      {error && (
        <Text accessibilityLiveRegion="polite" style={[s.error, { color: t.text, backgroundColor: t.dangerBg, borderLeftWidth: 3, borderLeftColor: t.danger }]}>
          {error}
        </Text>
      )}

      {Platform.OS === 'web' ? (
        <PrimaryButton title="Descargar CSV" onPress={() => void descargar()} loading={bajando} disabled={!elegido || fechasMal || ordenMal} />
      ) : (
        // shortcut: en la app nativa no hay descarga; agregar expo-file-system + expo-sharing si se pide.
        <Text style={[s.nota, { color: t.textMuted }]}>La descarga de informes está disponible en la versión web.</Text>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { padding: space.md, paddingTop: 0, gap: space.md, maxWidth: 880, width: '100%', alignSelf: 'center' },
  titulo: { fontSize: 28, fontWeight: '800' },
  nota: { fontSize: 14, lineHeight: 20 },
  rapidos: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  error: { fontSize: 14, padding: space.md, borderRadius: 4 },
});
