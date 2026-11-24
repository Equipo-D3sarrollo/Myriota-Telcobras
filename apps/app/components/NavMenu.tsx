import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { usePathname, useRouter, type Href } from 'expo-router';
import { radius, space, useTheme } from '../constants/theme';
import { useAuth } from '../context/AuthContext';

type Icono = keyof typeof Feather.glyphMap;

// Solo lo que existe hoy. `admin`: solo lo ve ese rol (el servidor también lo bloquea).
const ITEMS: { ruta: Href; path: string; etiqueta: string; icono: Icono; admin?: boolean }[] = [
  { ruta: '/', path: '/', etiqueta: 'Panel', icono: 'grid' },
  { ruta: '/satelite', path: '/satelite', etiqueta: 'Satélite', icono: 'radio' },
  // El globo 3D es solo web: en la app nativa no se ofrece.
  ...(Platform.OS === 'web' ? [{ ruta: '/mapa' as Href, path: '/mapa', etiqueta: 'Mapa', icono: 'globe' as Icono }] : []),
  { ruta: '/informes', path: '/informes', etiqueta: 'Informes', icono: 'download' },
  { ruta: '/usuarios', path: '/usuarios', etiqueta: 'Usuarios', icono: 'users', admin: true },
  { ruta: '/soporte', path: '/soporte', etiqueta: 'Soporte', icono: 'life-buoy' },
  { ruta: '/perfil', path: '/perfil', etiqueta: 'Perfil', icono: 'user' },
];

function Entrada({ icono, etiqueta, activo, compacto, onPress }: {
  icono: Icono; etiqueta: string; activo?: boolean; compacto: boolean; onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ selected: !!activo }}
      style={({ pressed }) => [
        s.entrada,
        compacto && { justifyContent: 'center', paddingHorizontal: 0 },
        { backgroundColor: activo ? t.acento : 'transparent', opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Feather name={icono} size={20} color={activo ? t.primary : t.textMuted} />
      {!compacto && (
        <Text style={[s.etiqueta, { color: activo ? t.primary : t.textMuted, fontWeight: activo ? '700' : '500' }]}>
          {etiqueta}
        </Text>
      )}
      {!compacto && activo && <View style={[s.marca, { backgroundColor: t.brand }]} />}
    </Pressable>
  );
}

/** Menú de navegación: barra lateral en escritorio (puede quedar solo con iconos) y cajón en móvil. */
export function NavMenu({ compacto = false, onNavegar }: { compacto?: boolean; onNavegar?: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const { signOut, user } = useAuth();

  return (
    <View style={s.fill}>
      <View style={[s.logoFila, compacto && { justifyContent: 'center' }]}>
        <Feather name="wifi" size={26} color={t.brand} />
        {!compacto && (
          <Text accessibilityRole="header" style={[s.nombre, { color: t.text }]}>
            myriota
          </Text>
        )}
      </View>
      {/* Se desplaza en ventanas bajas: "Cerrar sesión" siempre queda a la vista. */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: space.xs }}>
        {ITEMS.filter((i) => !i.admin || user?.role === 'admin').map((i) => (
          <Entrada
            key={i.path}
            icono={i.icono}
            etiqueta={i.etiqueta}
            activo={pathname === i.path}
            compacto={compacto}
            onPress={() => {
              router.navigate(i.ruta);
              onNavegar?.();
            }}
          />
        ))}
      </ScrollView>
      <Entrada icono="log-out" etiqueta="Cerrar sesión" compacto={compacto} onPress={() => void signOut()} />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, gap: space.xs },
  logoFila: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md, paddingHorizontal: space.sm, marginBottom: space.md },
  nombre: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  entrada: {
    minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.sm + 4,
    paddingHorizontal: space.md, borderRadius: radius.lg,
  },
  etiqueta: { fontSize: 16, flex: 1 },
  marca: { width: 4, height: 20, borderRadius: 2 },
});
