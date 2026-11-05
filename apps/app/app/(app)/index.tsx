import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { PrimaryButton } from '../../components/ui';
import { radius, space, useTheme } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';

/** Marcador de posición: aquí irá el tablero de dispositivos cuando exista la ingesta. */
export default function HomeScreen() {
  const t = useTheme();
  const { user, signOut } = useAuth();

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: t.bg }]}>
      <View style={s.content}>
        <View>
          <Text accessibilityRole="header" style={[s.title, { color: t.text }]}>
            Hola, {user?.name}
          </Text>
          <Text style={[s.muted, { color: t.textMuted }]}>{user?.email}</Text>
        </View>

        <View style={[s.empty, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Feather name="radio" size={28} color={t.primary} accessibilityElementsHidden />
          <Text style={[s.emptyTitle, { color: t.text }]}>Aún no hay dispositivos conectados</Text>
          <Text style={[s.muted, { color: t.textMuted, textAlign: 'center' }]}>
            Cuando llegue el primer mensaje del satélite, tus mediciones aparecerán aquí.
          </Text>
        </View>

        <PrimaryButton title="Cerrar sesión" onPress={() => void signOut()} />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  content: { flex: 1, padding: space.lg, gap: space.lg, maxWidth: 720, width: '100%', alignSelf: 'center' },
  title: { fontSize: 24, fontWeight: '800' },
  muted: { fontSize: 15, lineHeight: 22 },
  empty: { borderWidth: 1, borderRadius: radius.lg, padding: space.xl, alignItems: 'center', gap: space.sm },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
});
