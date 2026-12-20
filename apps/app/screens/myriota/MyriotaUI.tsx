/**
 * Myriota Solar · piezas compartidas entre PanelScreen y SateliteScreen.
 * Fuente: Figma "Myriota_Designs" (frames 2:2 y 5:2).
 *
 * Incluye: tema claro/oscuro (conectado al tema de la app), tipografía Inter, <Art> (SVG),
 * tarjeta, chip, menú lateral, cabecera, pie y el "shell" de la pantalla.
 * La fuente se carga una vez en app/_layout.tsx con useMyriotaFonts().
 */
import React, { useMemo } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
  StyleProp,
} from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Feather } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { ForceDarkTheme, useModo, useTheme, type Theme } from '../../constants/theme';
import { ICONS, PANEL_ART } from './myriotaIcons';

/** Ancho mínimo de ventana para este diseño de escritorio; más angosto, la app usa sus pantallas adaptables. */
export const MYRIOTA_MIN_WIDTH = 1366;

/* ─────────────────────────── Tema ─────────────────────────── */

export const FONT = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/** Llama esto una vez en el layout raíz. En web las fuentes vienen de public/fonts (ver fuentes.web.ts). */
export { useMyriotaFonts } from './fuentes';

const light = {
  dark: false,
  bg: '#E6E9EC',
  surface: '#FFFFFF',
  surfaceAlt: '#F2F3F5', // selector de colegio, ayuda, termómetro, cabecera de tabla
  border: '#C4CAD0',
  divider: '#E3E6E9',
  track: '#E6E9EC',
  chip: '#EEF0F2',
  toggle: '#E3E6E9',
  text: '#1C1F22',
  textSecondary: '#4F5861',
  muted: '#5C656D',
  label: '#5C656D',
  subtle: '#6B747C',
  faint: '#7A838B',
  orange: '#EA580C',
  orangeSoft: '#FBEDE4',
  orangeSofter: '#FFF6EF',
  orangeBorder: '#FFD5B8',
  orangeText: '#C2410C',
  warnBg: '#FFF3E8',
  warnText: '#AF702F',
  tipBg: '#FFF2E7',
  tipTitle: '#C0885B',
  tipBody: '#7C6859',
  tipLink: '#A38269',
  orbitLabel: '#A58B77',
  orbitTitle: '#BE9474',
  satCardBorder: '#F0E9E2',
  tooltip: '#1C1F22',
  tooltipText: '#FFFFFF',
  tooltipSub: '#C7CCD0',
  timelineLine: '#F1E4D8',
  shadow: '#263038',
};

export type MyriotaTheme = typeof light;

/**
 * Modo oscuro = la paleta azul marino + naranja del proyecto (constants/theme.ts). Solo los
 * matices naranja suaves, que el tema de la app no tiene, se definen aquí.
 */
function darkFrom(t: Theme): MyriotaTheme {
  return {
    dark: true,
    bg: t.lienzo,
    surface: t.surface,
    surfaceAlt: t.surfaceMuted,
    border: t.border,
    divider: t.acento,
    track: t.acento,
    chip: t.acento,
    toggle: t.acento,
    text: t.text,
    textSecondary: t.textMuted,
    muted: t.textMuted,
    label: t.textMuted,
    subtle: t.textMuted,
    faint: t.textMuted,
    orange: t.brand,
    orangeSoft: '#33281F',
    orangeSofter: '#2A2420',
    orangeBorder: '#7C3A12',
    orangeText: t.brand,
    warnBg: '#2B1F12',
    warnText: t.warning,
    tipBg: '#22170F',
    tipTitle: '#E0A577',
    tipBody: '#D9C7B8',
    tipLink: '#C9A487',
    orbitLabel: '#B79C88',
    orbitTitle: '#D2A684',
    satCardBorder: t.border,
    tooltip: t.text,
    tooltipText: t.surface,
    tooltipSub: '#4F5861',
    timelineLine: t.acento,
    shadow: '#000000',
  };
}

/** Un solo tema para toda la app: lee el modo de constants/theme.ts y lo cambia con setModo. */
export function useMyriotaTheme() {
  const appTheme = useTheme();
  const { setModo } = useModo();
  const isDark = appTheme.esOscuro;
  const theme = useMemo(() => (isDark ? darkFrom(appTheme) : light), [isDark, appTheme]);
  return { theme, setDark: (v: boolean) => setModo(v ? 'dark' : 'light') };
}

/** Grises del diseño: en claro, el tono exacto de Figma; en oscuro, el texto secundario del tema. */
export function tone(t: MyriotaTheme, hex: string) {
  return t.dark ? t.muted : hex;
}

/* ───────────────────────── SVG del diseño ───────────────────────── */

/** En modo oscuro cambia solo los fondos claros de los SVG por los del tema. */
export function themedSvg(xml: string, t: MyriotaTheme) {
  if (!t.dark) return xml;
  return xml
    .replace(/fill="#FFF1E7"/gi, `fill="${t.orangeSoft}"`)
    .replace(/fill="#FFF3E9"/gi, `fill="${t.orangeSoft}"`)
    .replace(/fill="#FFE4D0"/gi, `fill="${t.orangeSoft}"`)
    .replace(/fill="#FAF7F3"/gi, `fill="${t.surfaceAlt}"`)
    .replace(/stroke="#F3F3F0"/gi, `stroke="${t.track}"`)
    .replace(/stroke="#F1F1EE"/gi, `stroke="${t.divider}"`)
    .replace(/stroke="#F0F2F3"/gi, `stroke="${t.divider}"`)
    .replace(/stroke="white"/gi, `stroke="${t.surface}"`)
    // halo del slider de elevación (fill blanco dentro de <g>, no los <clipPath>)
    .replace(/fill="white"\/><\/g>/g, `fill="${t.surface}"/></g>`);
}

export function Art({
  xml,
  width,
  height,
  style,
  preserveAspectRatio,
}: {
  xml: string;
  width: number;
  height: number;
  style?: StyleProp<ViewStyle>;
  /** Solo para gráficos que deben estirarse con su contenedor ("none"). */
  preserveAspectRatio?: string;
}) {
  const { theme } = useMyriotaTheme();
  const themed = useMemo(() => themedSvg(xml, theme), [xml, theme]);
  return (
    <View style={[{ width, height }, style]} pointerEvents="none" accessible={false}>
      <SvgXml xml={themed} width={width} height={height} preserveAspectRatio={preserveAspectRatio} />
    </View>
  );
}

/* ───────────────────────── Bloques básicos ───────────────────────── */

export function T({
  children,
  size,
  weight = 'regular',
  color,
  style,
  ...rest
}: Omit<TextProps, 'style'> & {
  children: React.ReactNode;
  size: number;
  weight?: keyof typeof FONT;
  color: string;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Text {...rest} style={[{ fontFamily: FONT[weight], fontSize: size, color, includeFontPadding: false }, style]}>
      {children}
    </Text>
  );
}

export function cardShadow(t: MyriotaTheme): ViewStyle {
  return {
    shadowColor: t.shadow,
    shadowOpacity: 0, // Sala de control: tarjetas planas, separadas por borde
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 6 },
    elevation: 0,
  };
}

export function Card({ style, children }: { style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const { theme: t } = useMyriotaTheme();
  return (
    <View style={[{ backgroundColor: t.surface, borderRadius: 4, borderWidth: 1, borderColor: t.border }, cardShadow(t), style]}>
      {children}
    </View>
  );
}

/** Chip con punto opcional (Pase programado, Óptimo, 54/54 paquetes…). */
export function Chip({
  label,
  bg,
  color,
  dotXml,
  width,
  height = 24,
  radius = 7,
  style,
}: {
  label: string;
  bg: string;
  color: string;
  dotXml?: string;
  width?: number;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', backgroundColor: bg, height, width, borderRadius: radius, paddingLeft: dotXml ? 9 : 10, paddingRight: 10 },
        style,
      ]}
    >
      {dotXml ? <Art xml={dotXml} width={6} height={6} style={{ marginRight: 8 }} /> : null}
      <T size={10} weight="medium" color={color} numberOfLines={1}>
        {label}
      </T>
    </View>
  );
}

/**
 * Marca de "dato de prueba": mientras el equipo no envía energía ni Myriota da telemetría de radio,
 * esas tarjetas usan valores de ejemplo y lo dicen (regla: el tablero no miente).
 */
export function DemoTag({ style }: { style?: StyleProp<ViewStyle> }) {
  const { theme: t } = useMyriotaTheme();
  return (
    <View
      accessible
      accessibilityLabel="Dato de prueba"
      style={[{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.warnBg, borderRadius: 6, paddingHorizontal: 7, height: 18 }, style]}
    >
      <T size={9} weight="semibold" color={t.warnText}>
        DATO DE PRUEBA
      </T>
    </View>
  );
}

/** Pressable con área táctil mínima de 44 px (hitSlop) y respuesta visual al tocar. */
export function Tap({
  onPress,
  label,
  style,
  children,
  hitSlop = 8,
}: {
  onPress?: () => void;
  label: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  hitSlop?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={hitSlop}
      style={({ pressed }) => [style as ViewStyle, pressed && { opacity: 0.7 }]}
    >
      {children}
    </Pressable>
  );
}

const iniciales = (nombre?: string) =>
  (nombre ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

/* ───────────────────────── Menú lateral ───────────────────────── */

export type MyriotaRoute = 'panel' | 'satelite' | 'mapa' | 'informes' | 'usuarios' | 'soporte' | 'perfil';

// El diseño no trae íconos para estas rutas: se usan del juego de la app, del mismo tamaño y trazo.
const FEATHER: Partial<Record<MyriotaRoute, keyof typeof Feather.glyphMap>> = { mapa: 'globe', informes: 'download', usuarios: 'users', soporte: 'life-buoy' };

/** Lleva cada destino del diseño a la ruta real de expo-router. */
export function useMyriotaNavigate() {
  const router = useRouter();
  return (r: MyriotaRoute) => router.navigate((r === 'panel' ? '/' : `/${r}`) as Href);
}

function NavItem({ route, active, label, onNavigate }: { route: MyriotaRoute; active: boolean; label: string; onNavigate?: (r: MyriotaRoute) => void }) {
  const { theme: t } = useMyriotaTheme();
  const idle = tone(t, '#697177');
  const icon =
    route === 'panel' ? (active ? ICONS.gridActive : ICONS.gridIdle) : route === 'satelite' ? (active ? ICONS.satActive : ICONS.satIdle) : route === 'perfil' ? ICONS.user : null;
  return (
    <Pressable
      onPress={() => onNavigate?.(route)}
      accessibilityRole="link"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        s.navItem,
        active && { backgroundColor: t.orangeSoft },
        pressed && !active && { backgroundColor: t.surfaceAlt },
      ]}
    >
      {icon ? <Art xml={icon} width={22} height={22} /> : <Feather name={FEATHER[route] ?? 'circle'} size={21} color={active ? t.orange : idle} />}
      <T size={14} weight={active ? 'semibold' : 'medium'} color={active ? t.orange : idle} style={{ marginLeft: 12, flex: 1 }}>
        {label}
      </T>
      {active ? <View style={[s.activeMark, { backgroundColor: t.orange }]} /> : null}
    </Pressable>
  );
}

export function Sidebar(props: Parameters<typeof SidebarGrafito>[0]) {
  return (
    <ForceDarkTheme>
      <SidebarGrafito {...props} />
    </ForceDarkTheme>
  );
}

function SidebarGrafito({
  active,
  onNavigate,
  userName,
  onSignOut,
  esAdmin,
}: {
  active: MyriotaRoute;
  onNavigate?: (r: MyriotaRoute) => void;
  userName?: string;
  onSignOut?: () => void;
  esAdmin?: boolean;
}) {
  const { theme: t } = useMyriotaTheme();
  return (
    <View style={[s.sidebar, { backgroundColor: t.surface, borderRightColor: t.border }]}>
      <View style={s.brandRow}>
        <Art xml={ICONS.wave} width={32} height={32} />
        <View style={{ marginLeft: 10 }}>
          <T size={25} weight="bold" color={t.text} style={{ lineHeight: 30 }}>
            solora
          </T>
          <T size={9} weight="semibold" color={t.muted} style={{ marginLeft: 2, marginTop: 3 }}>
            T E L C O B R A S
          </T>
        </View>
      </View>

      <T size={9} weight="semibold" color={t.muted} style={{ marginTop: 50, marginLeft: 8 }}>
        ESPACIO DE TRABAJO
      </T>
      {/* shortcut: aún no hay clientes ni sedes; muestra la cuenta. Con organizaciones, este bloque elige sede. */}
      <View accessible accessibilityLabel={`Espacio de trabajo: ${userName ?? ''}`} style={[s.schoolPicker, { backgroundColor: t.surfaceAlt }]}>
        <View style={[s.monogram, { backgroundColor: t.surface }]}>
          <T size={10} weight="bold" color={t.orange}>
            {iniciales(userName)}
          </T>
        </View>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <T size={12} weight="semibold" color={t.text} numberOfLines={1}>
            {userName ?? ''}
          </T>
          <T size={10} color={t.muted} style={{ marginTop: 5 }}>
            Mi instalación
          </T>
        </View>
      </View>

      {/* El menú se desplaza en ventanas bajas: "Cerrar sesión" siempre queda a la vista. */}
      <ScrollView style={{ flex: 1, marginTop: 40 }} contentContainerStyle={{ gap: 16 }}>
        <NavItem route="panel" label="Panel" active={active === 'panel'} onNavigate={onNavigate} />
        <NavItem route="satelite" label="Satélite" active={active === 'satelite'} onNavigate={onNavigate} />
        {Platform.OS === 'web' ? <NavItem route="mapa" label="Mapa" active={active === 'mapa'} onNavigate={onNavigate} /> : null}
        <NavItem route="informes" label="Informes" active={active === 'informes'} onNavigate={onNavigate} />
        {esAdmin ? <NavItem route="usuarios" label="Usuarios" active={active === 'usuarios'} onNavigate={onNavigate} /> : null}
        <NavItem route="soporte" label="Soporte" active={active === 'soporte'} onNavigate={onNavigate} />
        <NavItem route="perfil" label="Perfil" active={active === 'perfil'} onNavigate={onNavigate} />
      </ScrollView>

      <View style={[s.sessionDivider, { backgroundColor: t.border }]} />
      <Tap label="Cerrar sesión" onPress={onSignOut} style={s.logout}>
        <Art xml={ICONS.out} width={21} height={21} />
        <T size={12} weight="medium" color={t.muted} style={{ marginLeft: 13 }}>
          Cerrar sesión
        </T>
      </Tap>
      <T size={8} weight="medium" color={t.faint} style={{ marginLeft: 8, marginTop: 30 }}>
        SOLORA · TELCOBRAS
      </T>
    </View>
  );
}

/* ───────────────────────── Cabecera ───────────────────────── */

export function Header({
  section,
  greeting,
  subtitle,
  status,
  lastReading,
  nextPassIn,
  nextPassAt,
  dateLabel,
  userName,
  avatarUri,
  onPressNextPass,
  onPressAvatar,
}: {
  section: string;
  greeting: string;
  subtitle: string;
  /** Estado del equipo con su color (al día, con retraso, desactualizado). */
  status?: { label: string; color: string };
  lastReading?: string;
  /** null = sin dato de ventanas. */
  nextPassIn: string | null;
  nextPassAt?: string;
  dateLabel: string;
  userName?: string;
  avatarUri?: string;
  onPressNextPass?: () => void;
  onPressAvatar?: () => void;
}) {
  const { theme: t, setDark } = useMyriotaTheme();
  return (
    <View style={s.header}>
      <View style={{ flex: 1 }}>
        <T size={10} weight="semibold" color={t.muted} style={{ marginTop: 2 }}>
          {`MI INSTALACIÓN  /  ${section}`}
        </T>
        <T size={32} weight="semibold" color={t.text} style={{ marginTop: 38 }} accessibilityRole="header">
          {greeting}
        </T>
        <T size={14} color={t.textSecondary} style={{ marginTop: 9 }}>
          {subtitle}
        </T>
        {status || lastReading ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 13 }}>
            {status ? (
              <>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: status.color, marginLeft: 3, marginRight: 7 }} />
                <T size={11} weight="medium" color={tone(t, '#71797E')}>
                  {status.label}
                </T>
              </>
            ) : null}
            {status && lastReading ? (
              <T size={11} color={tone(t, '#B7BBBE')} style={{ marginHorizontal: 11 }}>
                •
              </T>
            ) : null}
            {lastReading ? (
              <T size={11} color={t.muted}>
                {lastReading}
              </T>
            ) : null}
          </View>
        ) : null}
      </View>

      <View style={{ alignItems: 'flex-end' }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          <Tap
            label={nextPassIn ? `Siguiente ventana de satélite ${nextPassIn}, a las ${nextPassAt}` : 'Siguiente ventana de satélite: sin datos'}
            onPress={onPressNextPass}
            style={[s.nextPass, { backgroundColor: t.surface, borderColor: t.satCardBorder }]}
          >
            <Art xml={ICONS.satSignal} width={50} height={50} />
            <View style={{ marginLeft: 15, flex: 1 }}>
              <T size={9} weight="semibold" color={tone(t, '#92908A')}>
                SIGUIENTE VENTANA DE SATÉLITE
              </T>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 9 }}>
                <T size={20} weight="semibold" color={t.text}>
                  {nextPassIn ?? 'Sin datos aún'}
                </T>
                {nextPassAt ? (
                  <T size={12} color={tone(t, '#80858A')} style={{ marginLeft: 16 }}>
                    {`•  ${nextPassAt}`}
                  </T>
                ) : null}
              </View>
            </View>
            {onPressNextPass ? <Art xml={ICONS.arrowOrange} width={18} height={18} /> : null}
          </Tap>

          <View style={[s.toggle, { backgroundColor: t.toggle }]} accessibilityRole="radiogroup" accessibilityLabel="Modo de color">
            <Tap label="Modo claro" onPress={() => setDark(false)} hitSlop={4} style={[s.toggleBtn, !t.dark && { backgroundColor: t.surface }]}>
              <Art xml={ICONS.sun} width={18} height={18} />
            </Tap>
            <Tap label="Modo oscuro" onPress={() => setDark(true)} hitSlop={4} style={[s.toggleBtn, t.dark && { backgroundColor: t.surface }]}>
              <Art xml={ICONS.moon} width={18} height={18} />
            </Tap>
          </View>

          <Tap label={`Perfil de ${userName ?? 'usuario'}`} onPress={onPressAvatar} style={[s.avatar, { backgroundColor: t.orangeSoft }]}>
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={s.avatarImg} accessibilityLabel="Foto de perfil" />
            ) : (
              <T size={16} weight="semibold" color={t.orange}>
                {iniciales(userName)}
              </T>
            )}
          </Tap>
        </View>

        <View style={[s.dateBtn, { backgroundColor: t.surface, borderColor: t.border }]}>
          <T size={10} weight="medium" color={tone(t, '#6E767B')} style={{ flex: 1 }}>
            {dateLabel}
          </T>
        </View>
      </View>
    </View>
  );
}

/* ───────────────────── Encabezado de sección y pie ───────────────────── */

export function SectionTitle({
  title,
  caption,
  captionSize = 11,
  captionRight = 0,
  demo,
}: {
  title: string;
  caption?: string;
  captionSize?: number;
  captionRight?: number;
  demo?: boolean;
}) {
  const { theme: t } = useMyriotaTheme();
  return (
    <View style={s.sectionTitle}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <T size={16} weight="semibold" color={t.text} accessibilityRole="header">
          {title}
        </T>
        {demo ? <DemoTag /> : null}
      </View>
      {caption ? (
        <T size={captionSize} color={t.label} style={{ marginRight: captionRight }}>
          {caption}
        </T>
      ) : null}
    </View>
  );
}

export function Footer() {
  const { theme: t } = useMyriotaTheme();
  return (
    <View style={s.footer}>
      <T size={10} color={t.subtle}>
        Energía que conecta comunidades.
      </T>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 116 }}>
        <Art xml={PANEL_ART.footerDot} width={5} height={5} style={{ marginRight: 10 }} />
        <T size={10} color={tone(t, '#929A9F')}>
          Telemetría satelital por Myriota
        </T>
      </View>
    </View>
  );
}

/* ───────────────────────── Shell de pantalla ───────────────────────── */

/** Contenido desplazable de la pantalla. El menú lateral lo pone el layout de la app (uno solo). */
export function ScreenShell({ header, children }: { header: React.ReactNode; children: React.ReactNode }) {
  const { theme: t } = useMyriotaTheme();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={s.content}>
        {header}
        {children}
        <Footer />
      </View>
    </ScrollView>
  );
}

/* ───────────────────────── Estilos ───────────────────────── */

const s = StyleSheet.create({
  sidebar: { width: 216, borderRightWidth: 1, paddingTop: 31, paddingHorizontal: 16, paddingBottom: 19 },
  brandRow: { flexDirection: 'row', alignItems: 'flex-start', marginLeft: 8 },
  schoolPicker: { marginTop: 13, height: 58, borderRadius: 4, flexDirection: 'row', alignItems: 'center', paddingLeft: 10, paddingRight: 22 },
  monogram: { width: 34, height: 34, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  navItem: { height: 48, borderRadius: 4, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8 },
  activeMark: { width: 3, height: 20, borderRadius: 0 },
  sessionDivider: { height: 1, marginHorizontal: 8, marginTop: 30 },
  logout: { flexDirection: 'row', alignItems: 'center', marginTop: 27, marginLeft: 15, height: 24 },
  content: { flex: 1, paddingLeft: 28, paddingRight: 32, paddingTop: 32, paddingBottom: 24 },
  header: { flexDirection: 'row', height: 152, marginBottom: 24 },
  nextPass: { width: 434, height: 78, borderRadius: 6, borderWidth: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 13, paddingRight: 16 },
  toggle: { width: 88, height: 44, borderRadius: 4, marginTop: 15, marginLeft: 26, flexDirection: 'row', alignItems: 'center', padding: 4, justifyContent: 'space-between' },
  toggleBtn: { width: 36, height: 36, borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 48, height: 48, borderRadius: 24, marginTop: 14, marginLeft: 20, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  avatarImg: { width: 48, height: 48 },
  dateBtn: { width: 222, height: 36, borderRadius: 4, borderWidth: 1, marginTop: 38, flexDirection: 'row', alignItems: 'center', paddingLeft: 11, paddingRight: 10 },
  sectionTitle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 20 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 24, marginTop: 20 },
});
