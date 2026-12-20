import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { Slot, usePathname, useRouter } from 'expo-router';
import { NavMenu } from '../../components/NavMenu';
import { ForceDarkTheme, radius, space, useEsOscuroElegido, useModo, useTheme } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { MYRIOTA_MIN_WIDTH, Sidebar, useMyriotaNavigate, type MyriotaRoute } from '../../screens/myriota/MyriotaUI';

const ANCHO = 248;
const ANCHO_COMPACTO = 80;

const iniciales = (nombre?: string) =>
  (nombre ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

function BotonIcono({ icono, etiqueta, onPress }: { icono: keyof typeof Feather.glyphMap; etiqueta: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={({ pressed }) => [s.boton, { backgroundColor: t.surface, opacity: pressed ? 0.6 : 1 }]}
    >
      <Feather name={icono} size={20} color={t.text} />
    </Pressable>
  );
}

/** Interruptor claro/oscuro: dice el modo con icono y con etiqueta. */
function Interruptor() {
  const t = useTheme();
  const { setModo } = useModo();
  const oscuro = useEsOscuroElegido();
  return (
    <View accessibilityRole="radiogroup" style={[s.interruptor, { backgroundColor: t.acento }]}>
      {([['light', 'sun', 'Tema claro'], ['dark', 'moon', 'Tema oscuro']] as const).map(([m, icono, etiqueta]) => {
        const activo = (m === 'dark') === oscuro;
        return (
          <Pressable
            key={m}
            onPress={() => setModo(m)}
            accessibilityRole="radio"
            accessibilityLabel={etiqueta}
            accessibilityState={{ checked: activo }}
            aria-checked={activo}
            style={[s.opcionTema, activo && { backgroundColor: t.surface }]}
          >
            <Feather name={icono} size={18} color={activo ? t.brand : t.textMuted} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** Superficie en grafito (también en tema claro): barra superior, menú lateral y cajón. */
function ZonaMando(props: ViewProps) {
  return (
    <ForceDarkTheme>
      <ZonaMandoFondo {...props} />
    </ForceDarkTheme>
  );
}

function ZonaMandoFondo({ style, ...resto }: ViewProps) {
  const t = useTheme();
  return <View {...resto} style={[{ backgroundColor: t.surface, borderColor: t.border }, style]} />;
}

/** Marco de la app: barra lateral en pantallas anchas, cajón con hamburguesa en móvil. */
export default function AppLayout() {
  const t = useTheme();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const pathname = usePathname();
  const navegar = useMyriotaNavigate();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const [compacto, setCompacto] = useState(false);
  const [cajon, setCajon] = useState(false);

  // Escritorio ancho: un solo menú, el del diseño de Figma. Panel y Satélite traen su propia
  // cabecera (con tema y avatar); Perfil y Mapa usan la barra superior, sin hamburguesa.
  if (width >= MYRIOTA_MIN_WIDTH) {
    const ruta: MyriotaRoute = (['satelite', 'mapa', 'informes', 'usuarios', 'soporte', 'perfil'] as const).find((r) => pathname === `/${r}`) ?? 'panel';
    const conCabecera = ruta === 'panel' || ruta === 'satelite';
    return (
      <SafeAreaView style={[s.fill, s.fila, { backgroundColor: t.lienzo }]}>
        <Sidebar active={ruta} onNavigate={navegar} userName={user?.name} onSignOut={() => void signOut()} esAdmin={user?.role === 'admin'} />
        <View style={s.fill}>
          {!conCabecera && (
            <View style={s.barra}>
              <View style={s.fill} />
              <Interruptor />
              <Pressable
                onPress={() => router.navigate('/perfil')}
                accessibilityRole="link"
                accessibilityLabel={`Perfil de ${user?.name ?? 'usuario'}`}
                style={[s.avatar, { backgroundColor: t.primary }]}
              >
                <Text style={[s.avatarTexto, { color: t.onPrimary }]}>{iniciales(user?.name)}</Text>
              </Pressable>
            </View>
          )}
          <Slot />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: t.lienzo }]}>
      <View style={s.fila}>
        {wide && (
          <ZonaMando style={[s.lateral, { width: compacto ? ANCHO_COMPACTO : ANCHO }]}>
            <NavMenu compacto={compacto} />
          </ZonaMando>
        )}
        <View style={s.fill}>
          <ZonaMando style={[s.barra, { marginBottom: space.sm }]}>
            <BotonIcono
              icono="menu"
              etiqueta={wide ? (compacto ? 'Expandir menú' : 'Contraer menú') : 'Abrir menú'}
              onPress={() => (wide ? setCompacto((c) => !c) : setCajon(true))}
            />
            <View style={s.fill} />
            <Interruptor />
            <Pressable
              onPress={() => router.navigate('/perfil')}
              accessibilityRole="link"
              accessibilityLabel={`Perfil de ${user?.name ?? 'usuario'}`}
              style={[s.avatar, { backgroundColor: t.primary }]}
            >
              <Text style={[s.avatarTexto, { color: t.onPrimary }]}>{iniciales(user?.name)}</Text>
            </Pressable>
          </ZonaMando>
          <Slot />
        </View>
      </View>

      {!wide && cajon && (
        <View style={StyleSheet.absoluteFill}>
          <Pressable
            onPress={() => setCajon(false)}
            accessibilityRole="button"
            accessibilityLabel="Cerrar menú"
            style={[StyleSheet.absoluteFill, { backgroundColor: t.scrim }]}
          />
          <ZonaMando accessibilityViewIsModal style={s.cajon}>
            <NavMenu onNavegar={() => setCajon(false)} />
          </ZonaMando>
        </View>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  fila: { flex: 1, flexDirection: 'row' },
  lateral: { borderRightWidth: 1, padding: space.md },
  cajon: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 288, padding: space.md },
  barra: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 4, padding: space.md },
  boton: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  interruptor: { flexDirection: 'row', padding: 4, borderRadius: 4, gap: 4 },
  opcionTema: { width: 44, height: 44, borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  avatarTexto: { fontSize: 16, fontWeight: '800' },
});
