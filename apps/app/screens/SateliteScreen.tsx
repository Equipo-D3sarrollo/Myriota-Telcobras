/**
 * Myriota Solar · Satélite
 * Figma "Myriota_Designs" → frame 5:2 ("Myriota Solar · Satélite").
 *
 * Datos reales (props `datos`): próxima ventana, elevación y pases de hoy (Access Times de Myriota).
 * "Telemetría LEO" usa DEMO: Myriota no entrega latencia ni SNR; la sección lleva "Dato de prueba".
 */
import React, { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { SAT_ART } from './myriota/myriotaIcons';
import {
  Art,
  Card,
  Chip,
  Header,
  MyriotaRoute,
  ScreenShell,
  SectionTitle,
  T,
  tone,
  useMyriotaTheme,
} from './myriota/MyriotaUI';

export interface PaseDatos {
  n: string; // "PASE 01"
  rango: string; // "04:44 – 04:50"
  ampm: string; // "p. m."
  duracion: string; // "06:22 min"
  elevacion: number;
  proximo: boolean;
  mayor: boolean;
}

/** Lo que la pantalla recibe de la app (datos de dominio, ya formateados). */
export interface SateliteDatos {
  usuario: string;
  estado: { label: string; color: string } | null;
  ultimaLectura: string | null;
  hoy: string; // "Hoy · 17 nov. 2026"
  proxima: { enCuanto: string; hora: string; ventana: string; inicio: string; fin: string; elevacion: number; enCurso: boolean } | null;
  pases: PaseDatos[];
  cargando: boolean;
  error: string | null;
}

// shortcut: telemetría de radio de ejemplo; Myriota no la expone por API. Quitar si nunca llega.
const DEMO = {
  latency: '1.8',
  rfLog: [
    { time: '04:01:32', event: 'Telemetría recibida', snr: '+9.2 dB', packets: '24 / 24', strong: true },
    { time: '04:01:18', event: 'Datos de sensores', snr: '+8.8 dB', packets: '18 / 18' },
    { time: '04:00:56', event: 'Enlace confirmado', snr: '+8.5 dB', packets: '12 / 12' },
  ],
};

/** Perfil del arco según la elevación: tres dibujos del diseño (baja, media, alta). */
const perfil = (elev: number) => (elev < 18 ? SAT_ART.elev14 : elev < 40 ? SAT_ART.elev21 : SAT_ART.elev60);

export default function SateliteScreen({ datos, onNavigate }: { datos: SateliteDatos; onNavigate?: (route: MyriotaRoute) => void }) {
  const { theme: t } = useMyriotaTheme();
  const d = datos;
  return (
    <ScreenShell
      header={
        <Header
          section="SATÉLITE"
          greeting={`Hola, ${d.usuario}`}
          subtitle="Cuándo pasa el satélite sobre tu instalación."
          status={d.estado ?? undefined}
          lastReading={d.ultimaLectura ?? undefined}
          nextPassIn={d.proxima?.enCuanto ?? null}
          nextPassAt={d.proxima?.hora}
          dateLabel={d.hoy}
          userName={d.usuario}
          onPressAvatar={() => onNavigate?.('perfil')}
        />
      }
    >
      {d.proxima ? (
        <NextPassHero p={d.proxima} />
      ) : (
        <Card style={{ height: 120, justifyContent: 'center', paddingHorizontal: 28 }}>
          <T size={14} color={d.error ? t.warnText : t.label} accessibilityRole={d.error ? 'alert' : undefined}>
            {d.cargando
              ? 'Consultando las ventanas de satélite…'
              : d.error ?? 'Sin ventanas en los próximos 3 días, o el sitio aún no está configurado.'}
          </T>
        </Card>
      )}

      <View style={{ marginTop: 20 }}>
        <SectionTitle title="Pases de hoy" caption={`Hora local · ${d.hoy.replace(/^Hoy · /, '')}`} captionRight={33} />
      </View>
      {d.pases.length > 0 ? (
        <View style={[styles.row, { marginTop: 18, height: 180 }]}>
          {d.pases.slice(0, 3).map((p) => (
            <PassCard key={p.n} pass={p} />
          ))}
        </View>
      ) : (
        <Card style={{ marginTop: 18, height: 80, justifyContent: 'center', paddingHorizontal: 24 }}>
          <T size={13} color={t.label}>
            No quedan ventanas hoy.
          </T>
        </Card>
      )}
      <PassFootnote />

      <View style={{ marginTop: 20 }}>
        <SectionTitle title="Telemetría LEO" caption="Métricas de ejemplo · Myriota no las entrega por API" captionSize={9} captionRight={75} demo />
      </View>
      <View style={[styles.row, { marginTop: 20, height: 246 }]}>
        <ConstellationCard />
        <LatencyCard />
        <RfLogCard />
      </View>
    </ScreenShell>
  );
}

/* ───────────────────────── Próxima ventana (hero) ───────────────────────── */

function NextPassHero({ p }: { p: NonNullable<SateliteDatos['proxima']> }) {
  const { theme: t } = useMyriotaTheme();
  const pct = Math.min(1, p.elevacion / 90);
  const grados = `${Math.round(p.elevacion)}°`;
  // En el diseño (1512 px) la elevación va a 602 px; en pantallas más angostas se corre para no pisar el esquema.
  const [areaW, setAreaW] = useState(804);
  const elevLeft = Math.min(602, areaW - 120);
  return (
    <Card style={{ height: 240, flexDirection: 'row' }}>
      <View
        style={{ flex: 1 }}
        onLayout={(e: LayoutChangeEvent) => setAreaW(e.nativeEvent.layout.width)}
        accessible
        accessibilityLabel={`Próxima ventana de satélite ${p.enCuanto}, de ${p.ventana}. Elevación máxima ${grados}.`}
      >
        <Chip
          label={p.enCurso ? 'Pase en curso' : 'Pase programado'}
          bg={t.orangeSoft}
          color={t.dark ? t.orangeText : '#BE692D'}
          dotXml={SAT_ART.chipDotOrange}
          radius={8}
          style={{ position: 'absolute', left: 28, top: 24 }}
        />
        <T size={20} weight="medium" color={t.text} style={{ position: 'absolute', left: 28, top: 66 }}>
          Próxima ventana de satélite:
        </T>
        <View style={{ position: 'absolute', left: 28, top: 94, right: areaW - elevLeft + 30, flexDirection: 'row', alignItems: 'flex-start' }}>
          <T size={44} weight="semibold" color={t.text} numberOfLines={1} style={{ flexShrink: 0 }}>
            {p.enCuanto}
          </T>
          <T size={18} weight="medium" color={tone(t, '#777F85')} style={{ marginLeft: 24, marginTop: 22, flexShrink: 1 }} numberOfLines={1}>
            {p.ventana}
          </T>
        </View>

        <View style={{ position: 'absolute', left: elevLeft - 26, top: 73, width: 1, height: 70, backgroundColor: t.divider }} />
        <T size={9} weight="semibold" color={t.label} style={{ position: 'absolute', left: elevLeft, top: 78 }}>
          ELEVACIÓN MÁXIMA
        </T>
        <T size={34} weight="semibold" color={t.orange} style={{ position: 'absolute', left: elevLeft, top: 97 }}>
          {grados}
        </T>

        {/* Visibilidad prevista */}
        <View style={styles.visibility}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingRight: 20 }}>
            <T size={11} weight="medium" color={tone(t, '#747D83')}>
              Visibilidad prevista
            </T>
            <T size={11} weight="semibold" color={t.orange}>
              {`${grados} / 90°`}
            </T>
          </View>
          <View style={{ marginTop: 13, height: 7 }}>
            <View style={[styles.track, { backgroundColor: t.track }]} />
            <View style={[styles.trackFill, { backgroundColor: t.orange, width: `${pct * 100}%` }]} />
            <View style={{ position: 'absolute', left: `${pct * 100}%`, top: -4, marginLeft: -7.5 }}>
              <Art xml={SAT_ART.sliderHalo} width={15} height={15} />
              <Art xml={SAT_ART.sliderDot} width={7} height={7} style={{ position: 'absolute', left: 4, top: 4 }} />
            </View>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 11, paddingRight: 11 }}>
            <T size={9} color={t.subtle}>
              Horizonte · 0°
            </T>
            <T size={9} color={t.subtle}>
              Cénit · 90°
            </T>
          </View>
        </View>
      </View>

      {/* Esquema de la pasada: Myriota da horas y elevación, no la trayectoria real. */}
      <View
        style={[styles.orbitPanel, { backgroundColor: t.orangeSofter }]}
        accessible
        accessibilityLabel={`Esquema del próximo pase: inicio ${p.inicio}, fin ${p.fin}, elevación ${grados}`}
      >
        <T size={9} weight="semibold" color={t.orbitTitle} style={{ position: 'absolute', left: 20, top: 15 }}>
          TRAYECTORIA DEL PRÓXIMO PASE (ESQUEMA)
        </T>
        <Art xml={SAT_ART.orbitArc} width={376} height={139} style={{ position: 'absolute', left: 20, top: 43 }} />
        <Art xml={SAT_ART.satMyriota} width={29} height={29} style={{ position: 'absolute', left: 316, top: 104 }} />
        <T size={12} weight="semibold" color={t.orange} style={{ position: 'absolute', left: 253, top: 138 }}>
          {grados}
        </T>
        <T size={9} color={t.orbitLabel} style={{ position: 'absolute', left: 20, top: 185 }}>
          {`AOS · ${p.inicio}`}
        </T>
        <T size={9} color={t.orbitLabel} style={{ position: 'absolute', left: 169, top: 185 }}>
          Tu instalación
        </T>
        <T size={9} color={t.orbitLabel} style={{ position: 'absolute', left: 329, top: 185 }}>
          {`LOS · ${p.fin}`}
        </T>
      </View>
    </Card>
  );
}

/* ───────────────────────── Pases de hoy ───────────────────────── */

function PassCard({ pass: p }: { pass: PaseDatos }) {
  const { theme: t } = useMyriotaTheme();
  const grados = `${Math.round(p.elevacion)}°`;
  const chip = p.mayor ? 'Mayor elevación' : p.proximo ? 'Siguiente' : null;
  return (
    <Card style={[{ flex: 1 }, p.proximo && { borderWidth: 1, borderColor: t.orangeBorder }]}>
      <View
        style={{ flex: 1 }}
        accessible
        accessibilityLabel={`${p.n}, de ${p.rango} ${p.ampm}. Duración ${p.duracion}. Elevación ${grados}. ${p.proximo ? 'Próximo pase' : 'Programado'}${p.mayor ? '. Mayor elevación del día' : ''}`}
      >
        <T size={10} weight="semibold" color={p.proximo ? t.orange : t.label} style={{ position: 'absolute', left: 21, top: 18 }}>
          {p.n}
        </T>
        {chip ? (
          <Chip
            label={chip}
            bg={p.proximo ? t.orangeSoft : t.dark ? t.chip : '#F6F7F8'}
            color={p.proximo ? t.orangeText : tone(t, '#7C858C')}
            dotXml={p.proximo ? SAT_ART.chipDotOrange : SAT_ART.chipDotGray}
            style={{ position: 'absolute', right: 22, top: 14 }}
          />
        ) : null}
        <T size={24} weight="semibold" color={t.text} style={{ position: 'absolute', left: 21, top: 52 }}>
          {p.rango}
        </T>
        <T size={12} color={t.label} style={{ position: 'absolute', left: 207, top: 61 }}>
          {p.ampm}
        </T>
        <Art xml={perfil(p.elevacion)} width={125} height={48} style={{ position: 'absolute', right: 22, top: 62 }} />

        <View style={{ position: 'absolute', left: 21, right: 22, top: 114, height: 1, backgroundColor: t.divider }} />
        <T size={10} color={t.label} style={{ position: 'absolute', left: 21, top: 129 }}>
          Duración
        </T>
        <T size={13} weight="semibold" color={t.text} style={{ position: 'absolute', left: 21, top: 148 }}>
          {p.duracion}
        </T>
        <View style={{ position: 'absolute', left: 172, top: 131, width: 1, height: 30, backgroundColor: t.divider }} />
        <T size={10} color={t.label} style={{ position: 'absolute', left: 196, top: 129 }}>
          Elevación
        </T>
        <T size={13} weight="semibold" color={t.text} style={{ position: 'absolute', left: 196, top: 148 }}>
          {grados}
        </T>
        <T size={10} weight="medium" color={p.proximo ? t.orange : tone(t, '#929AA0')} style={{ position: 'absolute', right: 22, top: 148 }}>
          {p.proximo ? 'Próximo pase' : 'Programado'}
        </T>
      </View>
    </Card>
  );
}

function PassFootnote() {
  const { theme: t } = useMyriotaTheme();
  return (
    <T size={9} color={t.subtle} style={{ marginTop: 9 }}>
      Horarios redondeados al minuto · Una ventana no garantiza que el equipo envíe; el mensaje puede tardar de 1 a 5 horas.
    </T>
  );
}

/* ───────────────────────── Telemetría LEO (ejemplo) ───────────────────────── */

function ConstellationCard() {
  const { theme: t } = useMyriotaTheme();
  return (
    <Card style={{ flex: 294 }}>
      <View style={{ flex: 1 }} accessible accessibilityLabel="Dato de prueba. Constelación Myriota operativa. Red de órbita terrestre baja.">
        <T size={13} weight="medium" color={t.text} style={{ position: 'absolute', left: 22, top: 21 }}>
          Constelación Myriota
        </T>
        <Art xml={SAT_ART.sliderDot} width={7} height={7} style={{ position: 'absolute', left: 24, top: 66 }} />
        <T size={26} weight="semibold" color={t.text} style={{ position: 'absolute', left: 40, top: 56 }}>
          Operativa
        </T>
        <T size={11} color={t.label} style={{ position: 'absolute', left: 22, top: 93 }}>
          Red de órbita terrestre baja
        </T>
        <Chip label="Efemérides disponibles" bg={t.orangeSoft} color={t.orangeText} height={25} style={{ position: 'absolute', left: 22, top: 128 }} />
        <Art xml={SAT_ART.constellation} width={84} height={66} style={{ position: 'absolute', right: 22, top: 108 }} />

        <View style={{ position: 'absolute', left: 22, right: 22, top: 181, height: 1, backgroundColor: t.divider }} />
        <T size={11} color={t.label} style={{ position: 'absolute', left: 22, top: 197 }}>
          Equipo local
        </T>
        <View style={{ position: 'absolute', right: 33, top: 198, flexDirection: 'row', alignItems: 'center' }}>
          <Art xml={SAT_ART.chipDotGray} width={6} height={6} style={{ marginRight: 7 }} />
          <T size={10} color={tone(t, '#929A9F')}>
            Offline
          </T>
        </View>
        <T size={9} color={t.subtle} style={{ position: 'absolute', left: 22, top: 221 }}>
          A la espera del próximo pase
        </T>
      </View>
    </Card>
  );
}

function LatencyCard() {
  const { theme: t } = useMyriotaTheme();
  const [w, setW] = useState(294);
  return (
    <Card style={{ flex: 294 }}>
      <View style={{ flex: 1 }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={`Dato de prueba. Latencia del último enlace: ${DEMO.latency} segundos.`}>
        <T size={13} weight="medium" color={t.text} style={{ position: 'absolute', left: 22, top: 21 }}>
          Latencia del último enlace
        </T>
        <View style={{ position: 'absolute', left: 22, top: 56, flexDirection: 'row', alignItems: 'flex-start' }}>
          <T size={44} weight="semibold" color={t.text} style={{ lineHeight: 53 }}>
            {DEMO.latency}
          </T>
          <T size={22} weight="medium" color={tone(t, '#99A0A4')} style={{ marginLeft: 12, marginTop: 21 }}>
            s
          </T>
        </View>
        <T size={11} color={t.label} style={{ position: 'absolute', left: 22, top: 113 }}>
          Tiempo de entrega del paquete
        </T>
        <Art xml={SAT_ART.latencySpark} width={Math.min(250, w - 44)} height={39} preserveAspectRatio="none" style={{ position: 'absolute', left: 22, top: 143 }} />
        <T size={10} color={tone(t, '#899197')} style={{ position: 'absolute', left: 22, top: 197 }}>
          Durante la transmisión
        </T>
        <T size={9} color={t.subtle} style={{ position: 'absolute', left: 22, top: 221 }}>
          No incluye la espera entre pases
        </T>
      </View>
    </Card>
  );
}

// Columnas de la bitácora (Figma, tarjeta de 608 px). SNR y paquetes se anclan al borde derecho
// para que quepan cuando la tarjeta es más angosta.
function RfLogCard() {
  const { theme: t } = useMyriotaTheme();
  const [w, setW] = useState(608);
  const COL = { time: 24, dot: 105, event: 119, snr: w - 189, packets: w - 98 };
  return (
    <Card style={{ flex: 608 }}>
      <View style={StyleSheet.absoluteFill} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} />
      <T size={13} weight="medium" color={t.text} style={{ position: 'absolute', left: 22, top: 21 }} accessibilityRole="header">
        Bitácora de radiofrecuencia
      </T>
      <Chip label="54 / 54 paquetes" bg={t.orangeSoft} color={t.orangeText} dotXml={SAT_ART.chipDotOrange} height={27} radius={8} style={{ position: 'absolute', right: 22, top: 17, paddingLeft: 10 }} />
      <T size={10} color={t.label} style={{ position: 'absolute', left: 22, top: 50 }}>
        Sesión de ejemplo
      </T>

      {/* Encabezado de la tabla */}
      <View style={[styles.logHead, { backgroundColor: t.surfaceAlt }]}>
        {(
          [
            ['HORA', COL.time - 14],
            ['EVENTO RF', COL.dot - 16],
            ['SNR', COL.snr - 14],
            ['PAQUETES', COL.packets - 23],
          ] as const
        ).map(([label, left]) => (
          <T key={label} size={8} weight="semibold" color={tone(t, '#939BA1')} style={{ position: 'absolute', left, top: 10 }}>
            {label}
          </T>
        ))}
      </View>

      {DEMO.rfLog.map((r, i) => {
        const top = 123 + i * 35;
        return (
          <View key={r.time} accessible accessibilityLabel={`Dato de prueba. ${r.time}, ${r.event}, SNR ${r.snr}, paquetes ${r.packets}`}>
            <T size={10} weight="medium" color={tone(t, '#7B858C')} style={{ position: 'absolute', left: COL.time, top }}>
              {r.time}
            </T>
            <Art xml={r.strong ? SAT_ART.rfDotStrong : SAT_ART.rfDot} width={5} height={5} style={{ position: 'absolute', left: COL.dot, top: top + 4 }} />
            <T size={11} weight="medium" color={t.text} style={{ position: 'absolute', left: COL.event, top }}>
              {r.event}
            </T>
            <T size={10} color={tone(t, '#7B858C')} style={{ position: 'absolute', left: COL.snr, top }}>
              {r.snr}
            </T>
            <T size={10} color={tone(t, '#7B858C')} style={{ position: 'absolute', left: COL.packets, top }}>
              {r.packets}
            </T>
            {i < DEMO.rfLog.length - 1 ? (
              <View style={{ position: 'absolute', left: 22, right: 22, top: top + 24, height: 1, backgroundColor: t.divider }} />
            ) : null}
          </View>
        );
      })}

      <T size={9} color={t.subtle} style={{ position: 'absolute', left: 24, top: 225 }}>
        SNR: relación señal / ruido
      </T>
      <T size={9} weight="medium" color={t.dark ? t.orangeText : '#C27C49'} style={{ position: 'absolute', right: 40, top: 225 }}>
        Recepción completa
      </T>
    </Card>
  );
}

/* ───────────────────────── Estilos ───────────────────────── */

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 20 },
  visibility: { position: 'absolute', left: 28, right: 45, top: 169 },
  track: { position: 'absolute', left: 0, top: 0, bottom: 0, right: 0, borderRadius: 4 },
  trackFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 4 },
  orbitPanel: { width: 416, height: 208, marginTop: 16, marginRight: 16, borderRadius: 16, overflow: 'hidden' },
  logHead: { position: 'absolute', left: 14, right: 14, top: 78, height: 29, borderRadius: 7 },
});
