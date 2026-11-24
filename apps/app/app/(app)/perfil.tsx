import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Card } from '../../components/panel';
import { radius, space, useModo, useTheme, type Modo } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { ROL_ETIQUETA } from '../../services/auth';

type Icono = keyof typeof Feather.glyphMap;

const TEMAS: { modo: Modo; etiqueta: string; nota: string; icono: Icono }[] = [
  { modo: 'system', etiqueta: 'Sistema', nota: 'Automático', icono: 'monitor' },
  { modo: 'light', etiqueta: 'Claro', nota: 'De día', icono: 'sun' },
  { modo: 'dark', etiqueta: 'Oscuro', nota: 'De noche', icono: 'moon' },
];

// Aún no hay edición de perfil, cambio de contraseña ni avisos: por ahora los cambia el admin en Usuarios.
const AJUSTES: { icono: Icono; titulo: string; nota: string }[] = [
  { icono: 'edit-3', titulo: 'Editar perfil', nota: 'Nombre y datos de contacto' },
  { icono: 'lock', titulo: 'Seguridad y contraseña', nota: 'Cambiar la contraseña de acceso' },
  { icono: 'bell', titulo: 'Notificaciones', nota: 'Avisos cuando un equipo deja de reportar' },
];

const iniciales = (nombre?: string) =>
  (nombre ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

function Ajuste({ icono, titulo, nota }: { icono: Icono; titulo: string; nota: string }) {
  const t = useTheme();
  return (
    <View
      accessible
      accessibilityState={{ disabled: true }}
      accessibilityLabel={`${titulo}, ${nota}, próximamente`}
      style={[s.ajuste, { backgroundColor: t.lienzo }]}
    >
      <View style={[s.icono, { backgroundColor: t.surface }]}>
        <Feather name={icono} size={18} color={t.brand} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[s.ajusteTitulo, { color: t.text }]}>{titulo}</Text>
        <Text style={[s.nota, { color: t.textMuted }]}>{nota}</Text>
      </View>
      <Text style={[s.pronto, { color: t.textMuted, backgroundColor: t.surface }]}>Pronto</Text>
    </View>
  );
}

export default function PerfilScreen() {
  const t = useTheme();
  const { user, signOut } = useAuth();
  const { modo, setModo } = useModo();
  const { width } = useWindowDimensions();
  const wide = width >= 900;

  return (
    <ScrollView contentContainerStyle={s.content}>
      <View style={{ gap: space.xs }}>
        <Text accessibilityRole="header" style={[s.titulo, { color: t.text }]}>Perfil y configuración</Text>
        <Text style={[s.nota, { color: t.textMuted }]}>Tu cuenta, tu acceso y cómo se ve la aplicación.</Text>
      </View>

      <Card>
        <View style={[s.identidad, !wide && { flexDirection: 'column', alignItems: 'flex-start' }]}>
          <View style={[s.avatar, { backgroundColor: t.primary }]}>
            <Text style={[s.avatarTexto, { color: t.onPrimary }]}>{iniciales(user?.name)}</Text>
          </View>
          <View style={{ flex: 1, gap: space.xs + 2 }}>
            <Text style={[s.nombre, { color: t.text }]}>{user?.name}</Text>
            <View style={[s.rol, { backgroundColor: t.acento }]}>
              <Feather name="shield" size={13} color={t.primary} />
              <Text style={[s.rolTexto, { color: t.primary }]}>{user ? ROL_ETIQUETA[user.role] : ''}</Text>
            </View>
            <View style={s.fila}>
              <Feather name="mail" size={14} color={t.textMuted} />
              <Text style={[s.nota, { color: t.textMuted }]}>{user?.email}</Text>
            </View>
          </View>
        </View>
      </Card>

      <View style={[s.columnas, !wide && { flexDirection: 'column' }]}>
        <Card titulo="Preferencias y seguridad" subtitulo="Lo que podrás cambiar de tu cuenta" style={{ flex: 2 }}>
          {AJUSTES.map((a) => (
            <Ajuste key={a.titulo} {...a} />
          ))}
        </Card>

        <Card titulo="Apariencia" subtitulo="Cómo se ve la aplicación" style={{ flex: 1 }}>
          <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
            {TEMAS.map((o) => {
              const activo = modo === o.modo;
              return (
                <Pressable
                  key={o.modo}
                  onPress={() => setModo(o.modo)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: activo }}
                  aria-checked={activo}
                  accessibilityLabel={`Tema ${o.etiqueta}`}
                  style={({ pressed }) => [
                    s.tema,
                    { backgroundColor: activo ? t.acento : t.lienzo, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Feather name={o.icono} size={18} color={activo ? t.primary : t.textMuted} />
                  <Text style={[s.ajusteTitulo, { color: activo ? t.primary : t.text, flex: 1 }]}>{o.etiqueta}</Text>
                  {activo ? (
                    <Feather name="check" size={18} color={t.primary} />
                  ) : (
                    <Text style={[s.nota, { color: t.textMuted }]}>{o.nota}</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </Card>
      </View>

      <View style={[s.columnas, !wide && { flexDirection: 'column' }]}>
        <Card style={{ flex: 2, flexDirection: 'row', alignItems: 'center' }}>
          <View style={[s.icono, { backgroundColor: t.acento, width: 48, height: 48, borderRadius: 24 }]}>
            <Feather name="headphones" size={20} color={t.brand} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.ajusteTitulo, { color: t.text }]}>¿Necesitas ayuda?</Text>
            <Text style={[s.nota, { color: t.textMuted }]}>
              Para cambiar tus datos, tu acceso o los dispositivos que ves, abre una consulta en Soporte.
            </Text>
          </View>
        </Card>
        <Card style={{ flex: 1, justifyContent: 'center' }}>
          <Pressable
            onPress={() => void signOut()}
            accessibilityRole="button"
            accessibilityLabel="Cerrar sesión"
            style={({ pressed }) => [s.salir, { backgroundColor: t.dangerBg, opacity: pressed ? 0.7 : 1 }]}
          >
            <Feather name="log-out" size={18} color={t.danger} />
            <Text style={[s.salirTexto, { color: t.danger }]}>Cerrar sesión</Text>
          </Pressable>
        </Card>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { padding: space.md, paddingTop: 0, gap: space.lg - 4, width: '100%', maxWidth: 1180, alignSelf: 'center', paddingBottom: space.xl },
  titulo: { fontSize: 32, fontWeight: '800' },
  nota: { fontSize: 14, lineHeight: 20 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  identidad: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  avatar: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
  avatarTexto: { fontSize: 32, fontWeight: '800' },
  nombre: { fontSize: 26, fontWeight: '800' },
  rol: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, alignSelf: 'flex-start', paddingHorizontal: space.sm + 4, paddingVertical: space.xs, borderRadius: 999 },
  rolTexto: { fontSize: 13, fontWeight: '700' },
  columnas: { flexDirection: 'row', gap: space.md, alignItems: 'stretch' },
  ajuste: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, padding: space.sm + 4 },
  icono: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  ajusteTitulo: { fontSize: 16, fontWeight: '700' },
  pronto: { fontSize: 12, fontWeight: '600', paddingHorizontal: space.sm + 2, paddingVertical: space.xs, borderRadius: 999, overflow: 'hidden' },
  tema: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, paddingHorizontal: space.md },
  salir: { minHeight: 52, borderRadius: radius.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  salirTexto: { fontSize: 16, fontWeight: '800' },
});
