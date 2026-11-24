import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { MapaGlobo, type PuntoMapa } from '../../components/MapaGlobo';
import { Card, Chip, colorEstado, ESTADO } from '../../components/panel';
import { radius, space, useTheme } from '../../constants/theme';
import { apiDispositivos, type Dispositivo } from '../../services/dispositivos';
import { frescura, haceCuanto, type Frescura } from '../../services/frescura';
import { duracion, enCuanto, etiquetaDia, horaLocal } from '../../services/pasadas';
import { usePasadas } from '../../services/usePasadas';

/** Mapa (solo web): dónde están los dispositivos, su estado y cuándo pasa el satélite. */
export default function MapaScreen() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const oscuro = t.bg === '#0A0F1C';
  const { pasadas, ahora } = usePasadas();
  const [lista, setLista] = useState<Dispositivo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enfoque, setEnfoque] = useState<string | null>(null);

  useEffect(() => {
    apiDispositivos().then(setLista, (e) => setError(e instanceof Error ? e.message : 'No se pudieron cargar los dispositivos.'));
  }, []);

  const conEstado = useMemo(
    () => (lista ?? []).map((d) => ({ d, f: frescura(d.ultima.horaDispositivo) as Frescura })),
    [lista],
  );

  const puntos: PuntoMapa[] = useMemo(
    () =>
      conEstado
        .filter(({ d }) => d.ultima.latitud !== null && d.ultima.longitud !== null)
        .map(({ d, f }) => ({
          id: d.terminalId,
          lat: d.ultima.latitud!,
          lon: d.ultima.longitud!,
          color: colorEstado(t, f),
          titulo: `Módulo ${d.terminalId}`,
          detalle: [
            `${ESTADO[f].texto} · ${d.ultima.temperaturaC.toFixed(1)} °C`,
            `Último dato ${haceCuanto(d.ultima.horaDispositivo)}`,
          ],
        })),
    [conEstado, t],
  );

  const conteo = (f: Frescura) => conEstado.filter((x) => x.f === f).length;
  const hoy = (pasadas ?? []).filter((p) => etiquetaDia(p.inicio, ahora) === 'Hoy');
  const prox = pasadas?.[0];

  const panel = (
    <View style={{ gap: space.md }}>
      <Card titulo="Dispositivos instalados" subtitulo="Toca uno para ubicarlo en el mapa">
        {error && <Text style={{ color: t.danger }}>{error}</Text>}
        {lista === null && !error && <ActivityIndicator color={t.primary} />}
        {lista && (
          <View style={s.chips}>
            {(['live', 'idle', 'stale'] as const).map((f) => (
              <Chip key={f} texto={`${conteo(f)} ${ESTADO[f].texto.toLowerCase()}`} color={colorEstado(t, f)} icono={ESTADO[f].icono} />
            ))}
          </View>
        )}
        {conEstado.map(({ d, f }) => {
          const ubicado = d.ultima.latitud !== null && d.ultima.longitud !== null;
          return (
            <Pressable
              key={d.terminalId}
              disabled={!ubicado}
              onPress={() => setEnfoque(d.terminalId)}
              accessibilityRole="button"
              accessibilityLabel={`Módulo ${d.terminalId}, ${ESTADO[f].texto}${ubicado ? ', ver en el mapa' : ', sin ubicación'}`}
              style={({ pressed }) => [
                s.dispositivo,
                { backgroundColor: enfoque === d.terminalId ? t.acento : t.lienzo, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <View style={[s.punto, { backgroundColor: colorEstado(t, f) }]} />
              <View style={{ flex: 1 }}>
                <Text style={[s.fuerte, { color: t.text }]}>Módulo {d.terminalId}</Text>
                <Text style={[s.nota, { color: t.textMuted }]}>
                  {ESTADO[f].texto} · {haceCuanto(d.ultima.horaDispositivo)}
                  {ubicado ? '' : ' · sin ubicación'}
                </Text>
              </View>
              {ubicado && <Feather name="map-pin" size={18} color={t.brand} />}
            </Pressable>
          );
        })}
      </Card>

      <Card titulo="Ventanas de satélite" subtitulo="Cuándo hay un satélite visible sobre el sitio">
        {pasadas === null && <ActivityIndicator color={t.primary} />}
        {prox && (
          <View style={[s.proxima, { backgroundColor: t.acento }]}>
            <Feather name="radio" size={22} color={t.brand} />
            <View style={{ flex: 1 }}>
              <Text style={[s.mini, { color: t.textMuted }]}>PRÓXIMA VENTANA</Text>
              <Text style={[s.grande, { color: t.text }]}>{enCuanto(prox, ahora)}</Text>
              <Text style={[s.nota, { color: t.textMuted }]}>
                {horaLocal(prox.inicio)} – {horaLocal(prox.fin)} · {prox.elevacionGrados.toFixed(0)}°
              </Text>
            </View>
          </View>
        )}
        {hoy.length > 0 && <Text style={[s.mini, { color: t.textMuted }]}>HOY</Text>}
        {hoy.map((p) => (
          <View
            key={p.inicio}
            accessible
            accessibilityLabel={`${horaLocal(p.inicio)} a ${horaLocal(p.fin)}, duración ${duracion(p)}, elevación ${p.elevacionGrados.toFixed(0)} grados`}
            style={[s.ventana, { borderColor: t.border }]}
          >
            <Text style={[s.fuerte, { color: t.text, flex: 1 }]}>
              {horaLocal(p.inicio)} – {horaLocal(p.fin)}
            </Text>
            <Text style={[s.nota, { color: t.textMuted }]}>{duracion(p)}</Text>
            <Text style={[s.fuerte, { color: t.primary, width: 40, textAlign: 'right' }]}>{p.elevacionGrados.toFixed(0)}°</Text>
          </View>
        ))}
        {pasadas && hoy.length === 0 && <Text style={[s.nota, { color: t.textMuted }]}>No quedan ventanas hoy.</Text>}
      </Card>
    </View>
  );

  return (
    <View style={[s.fill, s.contenido, wide && { flexDirection: 'row' }]}>
      <View style={[s.mapa, { backgroundColor: t.surface, borderColor: t.bordeTarjeta }, wide ? { flex: 1 } : { height: 420 }]}>
        <MapaGlobo puntos={puntos} oscuro={oscuro} enfoque={enfoque} />
      </View>
      {wide ? (
        <ScrollView style={{ width: 360, flexGrow: 0 }} contentContainerStyle={{ paddingBottom: space.md }}>
          {panel}
        </ScrollView>
      ) : (
        panel
      )}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  contenido: { padding: space.md, paddingTop: 0, gap: space.md },
  mapa: { borderRadius: radius.xl, borderWidth: 1, overflow: 'hidden', minHeight: 420 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  dispositivo: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, padding: space.sm + 4 },
  punto: { width: 12, height: 12, borderRadius: 6 },
  proxima: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, padding: space.md },
  ventana: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm },
  fuerte: { fontSize: 15, fontWeight: '700' },
  nota: { fontSize: 13, lineHeight: 18 },
  mini: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  grande: { fontSize: 24, fontWeight: '800' },
});
