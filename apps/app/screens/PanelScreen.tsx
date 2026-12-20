/**
 * Myriota Solar · Panel de energía
 * Figma "Myriota_Designs" → frame 2:2 ("Myriota Solar · Panel de energía").
 *
 * Datos reales (props `datos`): estado, última lectura, próxima ventana, temperatura, actividad y
 * equipos. Batería, generación, rendimiento, historial y consejo usan DEMO hasta que el equipo envíe
 * energía; esas tarjetas llevan la marca "Dato de prueba".
 */
import React, { useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { PANEL_ART } from './myriota/myriotaIcons';
import {
  Art,
  Card,
  DemoTag,
  Header,
  MyriotaRoute,
  ScreenShell,
  SectionTitle,
  T,
  Tap,
  tone,
  useMyriotaTheme,
} from './myriota/MyriotaUI';

/** Lo que la pantalla recibe de la app (datos de dominio, ya formateados). */
export interface PanelDatos {
  usuario: string;
  estado: { label: string; color: string } | null;
  ultimaLectura: string | null; // "Última lectura hace 16 días"
  fechaLectura: string; // botón de fecha: "Última lectura · 28 oct. 2026"
  proxima: { enCuanto: string; hora: string } | null;
  temperatura: { valor: string; estado: string; desactualizado: boolean } | null;
  actividad: { titulo: string; sub: string }[];
  actividadFecha: string | null; // "28 OCT. 2026"
  equipos: { nombre: string; id: string; estado: string; color: string }[];
  /** Error al cargar (se muestra arriba, sin ocultar el resto). */
  aviso: string | null;
}

// shortcut: valores de ejemplo del diseño; quitar cuando el equipo envíe energía y batería en %.
const DEMO = {
  battery: { percent: 84, status: 'Capacidad óptima', measured: 'Valor de ejemplo' },
  generation: { value: '0.0', unit: 'kW', footnote: 'Esperando pase satelital de Myriota' },
  dailyYield: { value: '24.5', unit: 'kWh', delta: '+12.8%' },
  history: { subtitle: 'Curva de ejemplo · el equipo aún no envía energía', peak: '3.8 kW', peakAt: '12:00 p.m.', total: '24.5 kWh generados' },
};

type Period = '24h' | '7d' | '30d';

export default function PanelScreen({ datos, onNavigate }: { datos: PanelDatos; onNavigate?: (route: MyriotaRoute) => void }) {
  const { theme: t } = useMyriotaTheme();
  return (
    <ScreenShell
      header={
        <Header
          section="PANEL"
          greeting={`Hola, ${datos.usuario}`}
          subtitle="Cada rayo cuenta. Así está tu energía hoy."
          status={datos.estado ?? undefined}
          lastReading={datos.ultimaLectura ?? undefined}
          nextPassIn={datos.proxima?.enCuanto ?? null}
          nextPassAt={datos.proxima?.hora}
          dateLabel={datos.fechaLectura}
          userName={datos.usuario}
          onPressNextPass={() => onNavigate?.('satelite')}
          onPressAvatar={() => onNavigate?.('perfil')}
        />
      }
    >
      {datos.aviso ? (
        <Card style={{ marginBottom: 20, padding: 16, borderWidth: 1, borderColor: t.warnText }}>
          <T size={13} weight="medium" color={t.warnText} accessibilityRole="alert">
            {datos.aviso}
          </T>
        </Card>
      ) : null}
      <SectionTitle title="Tu energía, de un vistazo" caption="Lecturas de la última transmisión satelital" captionRight={104} />
      <View style={[styles.row, { marginTop: 20, height: 218 }]}>
        <BatteryCard />
        <TemperatureCard temp={datos.temperatura} />
        <GenerationCard />
        <YieldCard />
      </View>

      <View style={[styles.row, { marginTop: 20, height: 334 }]}>
        <HistoryCard />
        <ActivityCard items={datos.actividad} fecha={datos.actividadFecha} />
      </View>

      <View style={[styles.row, { marginTop: 20, height: 172 }]}>
        <TipCard />
        <InstallationCard devices={datos.equipos} />
      </View>
    </ScreenShell>
  );
}

/* ───────────────────────── Tarjetas de resumen ───────────────────────── */

function StatHeader({ icon, title, right }: { icon: string; title: string; right?: React.ReactNode }) {
  const { theme: t } = useMyriotaTheme();
  return (
    <View style={styles.statHeader}>
      <Art xml={icon} width={20} height={20} />
      <T size={13} weight="medium" color={t.text} style={{ marginLeft: 10, flex: 1 }}>
        {title}
      </T>
      {right}
    </View>
  );
}

function BigValue({ value, unit, unitSize = 20 }: { value: string; unit: string; unitSize?: number }) {
  const { theme: t } = useMyriotaTheme();
  return (
    <View style={styles.bigValue} accessible accessibilityLabel={`${value} ${unit}`}>
      <T size={44} weight="semibold" color={t.text} style={{ lineHeight: 53 }}>
        {value}
      </T>
      {unit ? (
        <T size={unitSize} weight="medium" color={tone(t, '#99A0A4')} style={{ marginLeft: 10, marginTop: unitSize > 20 ? 17 : 18 }}>
          {unit}
        </T>
      ) : null}
    </View>
  );
}

function BatteryCard() {
  const { theme: t } = useMyriotaTheme();
  const b = DEMO.battery;
  return (
    <Card style={styles.statCard}>
      <StatHeader icon={PANEL_ART.battery} title="Batería" right={<DemoTag />} />
      <View style={styles.gaugeWrap} accessible accessibilityLabel={`Batería ${b.percent} por ciento, ${b.status}, dato de prueba`}>
        <Art xml={PANEL_ART.gauge84} width={116} height={116} />
        <View style={styles.gaugeCenter}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <T size={36} weight="semibold" color={t.text} style={{ lineHeight: 44 }}>
              {b.percent}
            </T>
            <T size={16} weight="medium" color={t.label} style={{ marginTop: 17, marginLeft: 1 }}>
              %
            </T>
          </View>
          <T size={10} color={tone(t, '#777F83')}>
            {b.status}
          </T>
        </View>
      </View>
      <T size={11} color={t.label} style={[styles.statFoot, { left: 0, right: 0, textAlign: 'center' }]}>
        {b.measured}
      </T>
    </Card>
  );
}

function TemperatureCard({ temp }: { temp: PanelDatos['temperatura'] }) {
  const { theme: t } = useMyriotaTheme();
  const viejo = temp?.desactualizado ?? true;
  return (
    <Card style={styles.statCard}>
      <StatHeader icon={PANEL_ART.temp} title="Temperatura" />
      <View style={styles.valueBlock}>
        <BigValue value={temp?.valor ?? '—'} unit={temp ? '°C' : ''} unitSize={23} />
        <View style={[styles.statusPill, { backgroundColor: viejo ? t.warnBg : t.chip, alignSelf: 'flex-start', paddingRight: 10 }]}>
          <Art xml={PANEL_ART.clock} width={13} height={13} />
          <T size={10} weight="medium" color={viejo ? t.warnText : t.text} style={{ marginLeft: 7 }}>
            {temp?.estado ?? 'Sin lecturas'}
          </T>
        </View>
      </View>
      <T size={11} color={t.label} style={[styles.statFoot, { left: 22 }]}>
        Última lectura del sensor
      </T>
      {/* Termómetro ambiental (decorativo) */}
      <View style={[styles.thermo, { backgroundColor: t.surfaceAlt }]} accessible={false}>
        <View style={[styles.thermoCol, { backgroundColor: t.dark ? t.orangeSoft : '#FFE0C9', top: 19, height: 53 }]} />
        <View style={[styles.thermoCol, { backgroundColor: t.orange, top: 41, height: 31 }]} />
        <Art xml={PANEL_ART.thermoBulb} width={18} height={18} style={{ position: 'absolute', left: 9, top: 60 }} />
      </View>
    </Card>
  );
}

function GenerationCard() {
  const { theme: t } = useMyriotaTheme();
  const v = DEMO.generation;
  return (
    <Card style={styles.statCard}>
      <StatHeader icon={PANEL_ART.sunCard} title="Generación actual" right={<DemoTag />} />
      <View style={styles.valueBlock}>
        <BigValue value={v.value} unit={v.unit} />
        <View style={[styles.statusPill, { backgroundColor: t.dark ? t.chip : '#F4F5F6', width: 147 }]}>
          <Art xml={PANEL_ART.signal} width={15} height={15} />
          <T size={10} weight="medium" color={tone(t, '#6F787F')} style={{ marginLeft: 7 }}>
            Buscando señal
          </T>
        </View>
      </View>
      <T size={10} color={t.label} style={[styles.statFoot, { left: 22 }]}>
        {v.footnote}
      </T>
      <Art xml={PANEL_ART.orbitPulse} width={56} height={44} style={{ position: 'absolute', right: 22, top: 84 }} />
    </Card>
  );
}

function YieldCard() {
  const { theme: t } = useMyriotaTheme();
  const v = DEMO.dailyYield;
  // La curva mide 247 px en el diseño; en pantallas algo más angostas se ajusta a la tarjeta.
  const [w, setW] = useState(270);
  return (
    <Card style={styles.statCard}>
      <View style={StyleSheet.absoluteFill} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} />
      <StatHeader icon={PANEL_ART.bolt} title="Rendimiento diario" right={<DemoTag />} />
      <View style={[styles.valueBlock, { top: 76 }]}>
        <BigValue value={v.value} unit={v.unit} />
      </View>
      <Art xml={PANEL_ART.yieldSpark} width={Math.min(247, w - 46)} height={40} preserveAspectRatio="none" style={{ position: 'absolute', left: 23, top: 137 }} />
      <View style={[styles.statFoot, { left: 22, flexDirection: 'row' }]}>
        <T size={11} weight="semibold" color={t.orange}>
          {v.delta}
        </T>
        <T size={11} color={t.label} style={{ marginLeft: 15 }}>
          vs. lectura anterior
        </T>
      </View>
    </Card>
  );
}

/* ───────────────────────── Historial de generación ───────────────────────── */

const CHART_H = 125; // alto de la curva (Figma)
const Y_TICKS = [4, 3, 2, 1, 0];
const X_TICKS = ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'];
const PEAK_X = 350 / 718; // posición del pico (12:00) dentro de la curva

function HistoryCard() {
  const { theme: t } = useMyriotaTheme();
  const [period, setPeriod] = useState<Period>('24h');
  const [chartW, setChartW] = useState(718);
  const h = DEMO.history;
  const onLayout = (e: LayoutChangeEvent) => setChartW(Math.round(e.nativeEvent.layout.width));
  const peakLeft = chartW * PEAK_X;

  return (
    <Card style={{ flex: 812 }}>
      <View style={{ position: 'absolute', left: 24, top: 24, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <T size={16} weight="semibold" color={t.text} accessibilityRole="header">
          Historial de generación
        </T>
        <DemoTag />
      </View>
      <T size={11} color={t.label} style={{ position: 'absolute', left: 24, top: 52 }}>
        {h.subtitle}
      </T>

      {/* Selector de período */}
      <View style={[styles.segment, { borderBottomColor: t.border }]} accessibilityRole="tablist">
        {(
          [
            ['24h', '24 h', 57],
            ['7d', '7 días', 46],
            ['30d', '30 días', 50],
          ] as const
        ).map(([key, label, w]) => {
          const sel = period === key;
          return (
            <Pressable
              key={key}
              onPress={() => setPeriod(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: sel }}
              aria-selected={sel}
              accessibilityLabel={label}
              hitSlop={{ top: 9, bottom: 9 }}
              style={[styles.segmentBtn, { width: w, borderBottomColor: sel ? t.orange : 'transparent' }]}
            >
              <T size={10} weight={sel ? 'semibold' : 'regular'} color={sel ? t.text : t.label}>
                {label}
              </T>
            </Pressable>
          );
        })}
      </View>

      {/* Leyenda */}
      <View style={{ position: 'absolute', left: 25, top: 85, flexDirection: 'row', alignItems: 'center' }}>
        <Art xml={PANEL_ART.legendDot} width={7} height={7} />
        <T size={10} weight="medium" color={tone(t, '#727A80')} style={{ marginLeft: 8 }}>
          Energía solar
        </T>
      </View>
      <T size={9} color={tone(t, '#A0A6AA')} style={{ position: 'absolute', left: 24, top: 119 }}>
        Potencia (kW)
      </T>

      {/* Etiquetas eje Y */}
      {Y_TICKS.map((v, i) => (
        <T key={v} size={10} color={tone(t, '#A3A9AD')} style={{ position: 'absolute', left: 28, top: 141 + i * 31 }}>
          {v}
        </T>
      ))}

      {/* Área del gráfico */}
      <View
        style={{ position: 'absolute', left: 62, right: 32, top: 147, height: CHART_H }}
        onLayout={onLayout}
        accessible
        accessibilityLabel={`Curva de ejemplo de generación solar de 24 horas. Pico de ${h.peak} a las ${h.peakAt}. Dato de prueba`}
      >
        {Y_TICKS.map((v, i) => (
          <View key={v} style={[styles.gridLine, { top: i * 31, backgroundColor: t.divider }]} />
        ))}
        {/* La curva se estira en X para seguir el ancho real de la tarjeta (718 px en el diseño). */}
        <Art xml={PANEL_ART.curve24h} width={chartW} height={CHART_H} preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top: 0 }} />
        <Art xml={PANEL_ART.peakRef} width={1} height={121} style={{ position: 'absolute', left: peakLeft, top: 3 }} />
        <Art xml={PANEL_ART.peakDot} width={11} height={11} style={{ position: 'absolute', left: peakLeft - 5, top: -2 }} />
        <View style={[styles.tooltip, { left: peakLeft + 16, backgroundColor: t.tooltip }]}>
          <T size={14} weight="semibold" color={t.tooltipText}>
            {h.peak}
          </T>
          <T size={9} color={t.tooltipSub} style={{ marginTop: 4 }}>
            {h.peakAt}
          </T>
        </View>
      </View>

      {/* Etiquetas eje X */}
      {X_TICKS.map((label, i) => (
        <T
          key={label}
          size={10}
          color={tone(t, '#949CA2')}
          style={{ position: 'absolute', top: 283, left: 62 + (chartW * i) / 6 - 14, width: 28, textAlign: 'center' }}
        >
          {label}
        </T>
      ))}

      <T size={10} weight="medium" color={tone(t, '#7F878D')} style={{ position: 'absolute', left: 24, top: 312 }}>
        {h.total}
      </T>
      <T size={9} color={tone(t, '#969DA2')} style={{ position: 'absolute', right: 80, top: 312 }}>
        Datos conservados durante la desconexión
      </T>
    </Card>
  );
}

/* ───────────────────────── Actividad reciente ───────────────────────── */

function ActivityCard({ items, fecha }: { items: PanelDatos['actividad']; fecha: string | null }) {
  const { theme: t } = useMyriotaTheme();
  const lista = items.slice(0, 4);
  return (
    <Card style={{ flex: 404 }}>
      <T size={16} weight="semibold" color={t.text} style={{ position: 'absolute', left: 24, top: 24 }} accessibilityRole="header">
        Actividad reciente
      </T>
      <T size={11} color={t.label} style={{ position: 'absolute', left: 24, top: 52 }}>
        Últimas comunicaciones del sistema
      </T>
      {fecha ? (
        <View style={[styles.dateChip, { backgroundColor: t.dark ? t.chip : '#F7F8F9' }]}>
          <T size={9} weight="medium" color={tone(t, '#92999E')}>
            {fecha}
          </T>
        </View>
      ) : null}

      {lista.length === 0 ? (
        <T size={12} color={t.label} style={{ position: 'absolute', left: 24, top: 95 }}>
          Aún no llegan mensajes del equipo.
        </T>
      ) : null}

      {lista.map((it, i) => {
        const top = 95 + i * 53;
        return (
          <View key={`${it.titulo}-${it.sub}`} accessible accessibilityLabel={`${it.titulo}. ${it.sub}`}>
            {i < lista.length - 1 ? (
              <View style={{ position: 'absolute', left: 28, top: top + 10, width: 1, height: 39, backgroundColor: t.timelineLine }} />
            ) : null}
            <Art xml={i === 0 ? PANEL_ART.timelineDotStrong : PANEL_ART.timelineDot} width={9} height={9} style={{ position: 'absolute', left: 24, top }} />
            <T size={12} weight="medium" color={t.text} style={{ position: 'absolute', left: 46, top: top - 4 }}>
              {it.titulo}
            </T>
            <T size={10} color={tone(t, '#92999E')} style={{ position: 'absolute', left: 46, top: top + 18 }}>
              {it.sub}
            </T>
          </View>
        );
      })}
    </Card>
  );
}

/* ───────────────────────── Consejo Solora ───────────────────────── */

function TipCard() {
  const { theme: t } = useMyriotaTheme();
  // El texto mide 590 px en el diseño; si la tarjeta es más angosta, se acorta para no pisar la ilustración.
  const [w, setW] = useState(812);
  return (
    <View
      accessible
      accessibilityLabel="Consejo Solora, dato de prueba. Mañana estará nublado en la zona. Recomendamos reducir el consumo de equipos no esenciales."
      onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
      style={[styles.tip, { flex: 812, backgroundColor: t.tipBg, borderColor: t.orangeBorder }]}
    >
      <View style={[styles.tipIcon, { backgroundColor: t.surface }]}>
        <Art xml={PANEL_ART.bulb} width={20} height={20} />
      </View>
      <View style={{ position: 'absolute', left: 78, top: 23, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <T size={16} weight="semibold" color={t.text}>
          Consejo Solora
        </T>
        <DemoTag />
      </View>
      <T size={8} weight="semibold" color={t.tipTitle} style={{ position: 'absolute', left: 78, top: 48 }}>
        UN POCO DE PREVISIÓN, MÁS ENERGÍA
      </T>
      <T size={13} color={t.tipBody} style={{ position: 'absolute', left: 24, top: 82, width: Math.min(590, w - 176), lineHeight: 16 }}>
        Mañana estará nublado en la zona. Recomendamos reducir el consumo de equipos no esenciales.
      </T>
      <T size={10} color={t.tipLink} style={{ position: 'absolute', left: 24, top: 137 }}>
        Cuida tu reserva para mantener el colegio conectado.
      </T>
      <Art xml={PANEL_ART.illustration} width={112} height={112} style={{ position: 'absolute', right: 28, top: 33 }} />
    </View>
  );
}

/* ───────────────────────── Tu instalación ───────────────────────── */

function InstallationCard({ devices }: { devices: PanelDatos['equipos'] }) {
  const { theme: t } = useMyriotaTheme();
  const lista = devices.slice(0, 2); // el diseño tiene sitio para dos; con más clientes irá a "Dispositivos"
  return (
    <Card style={{ flex: 404 }}>
      <T size={15} weight="semibold" color={t.text} style={{ position: 'absolute', left: 24, top: 23 }} accessibilityRole="header">
        Tu instalación
      </T>
      <View style={[styles.countChip, { backgroundColor: t.chip }]}>
        <T size={10} weight="medium" color={tone(t, '#858D93')}>
          {`${devices.length} ${devices.length === 1 ? 'equipo' : 'equipos'}`}
        </T>
      </View>

      {lista.map((dev, i) => {
        const top = i === 0 ? 67 : 124;
        return (
          <View key={dev.id} accessible accessibilityLabel={`${dev.nombre}, ${dev.id}, ${dev.estado}`}>
            <Art xml={PANEL_ART.school} width={24} height={24} style={{ position: 'absolute', left: 24, top: top + 1 }} />
            <T size={12} weight="medium" color={t.text} style={{ position: 'absolute', left: 61, top }}>
              {dev.nombre}
            </T>
            <T size={9} color={tone(t, '#9AA1A6')} style={{ position: 'absolute', left: 61, top: top + 20 }}>
              {dev.id}
            </T>
            <View style={{ position: 'absolute', right: 24, top: top + 4, flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dev.color, marginRight: 7 }} />
              <T size={10} color={tone(t, '#929A9F')}>
                {dev.estado}
              </T>
            </View>
          </View>
        );
      })}
      {lista.length > 1 ? <View style={{ position: 'absolute', left: 24, right: 24, top: 109, height: 1, backgroundColor: t.divider }} /> : null}
    </Card>
  );
}

/* ───────────────────────── Estilos ───────────────────────── */

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 20 },
  statCard: { flex: 1, height: 218 },
  statHeader: { position: 'absolute', left: 22, right: 18, top: 21, height: 20, flexDirection: 'row', alignItems: 'center' },
  gaugeWrap: { position: 'absolute', top: 58, alignSelf: 'center', width: 116, height: 116 },
  gaugeCenter: { position: 'absolute', top: 33, left: 0, right: 0, alignItems: 'center' },
  valueBlock: { position: 'absolute', left: 22, top: 76 },
  bigValue: { flexDirection: 'row', alignItems: 'flex-start' },
  statusPill: { height: 25, borderRadius: 7, marginTop: 14, flexDirection: 'row', alignItems: 'center', paddingLeft: 8 },
  statFoot: { position: 'absolute', top: 191 },
  thermo: { position: 'absolute', right: 34, top: 79, width: 36, height: 88, borderRadius: 18 },
  thermoCol: { position: 'absolute', left: 15, width: 6, borderRadius: 3 },
  segment: { position: 'absolute', right: 24, top: 22, height: 34, flexDirection: 'row', borderBottomWidth: 1 },
  segmentBtn: { height: 34, borderBottomWidth: 2, marginBottom: -1, alignItems: 'center', justifyContent: 'center' },
  gridLine: { position: 'absolute', left: 0, right: 0, height: 1 },
  tooltip: { position: 'absolute', top: -43, width: 115, height: 49, borderRadius: 4, paddingLeft: 12, paddingTop: 7 },
  dateChip: { position: 'absolute', right: 24, top: 27, height: 21, borderRadius: 6, paddingHorizontal: 13, justifyContent: 'center' },
  tip: { height: 172, borderRadius: 6, borderWidth: 1 },
  tipIcon: { position: 'absolute', left: 24, top: 24, width: 40, height: 40, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  countChip: { position: 'absolute', right: 24, top: 22, height: 23, borderRadius: 7, paddingHorizontal: 13, justifyContent: 'center' },
});
