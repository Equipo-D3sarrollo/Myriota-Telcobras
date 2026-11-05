import { useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { PrimaryButton, TextField } from '../../components/ui';
import { radius, space, useTheme } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';

const FEATURES = [
  { icon: 'thermometer', text: 'Temperatura y humedad en un solo tablero' },
  { icon: 'radio', text: 'Datos por satélite, casi en tiempo real' },
  { icon: 'shield', text: 'Acceso protegido con sesión segura' },
] as const;

function Brand({ large }: { large?: boolean }) {
  const t = useTheme();
  return (
    <View style={s.brandRow}>
      <View style={[s.logo, { backgroundColor: t.primary }]}>
        <Feather name="radio" size={22} color={t.onPrimary} />
      </View>
      <Text accessibilityRole="header" style={[s.brandName, { color: t.text, fontSize: large ? 28 : 22 }]}>
        Myriota
      </Text>
    </View>
  );
}

export default function LoginScreen() {
  const t = useTheme();
  const { signIn } = useAuth();
  const { width } = useWindowDimensions();
  const wide = width >= 900;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  async function submit() {
    if (loading) return;
    setFormError(null);
    const trimmed = email.trim();
    const emailOk = /^\S+@\S+\.\S+$/.test(trimmed);
    setEmailError(emailOk ? null : 'Escribe un correo válido.');
    if (!emailOk || !password) {
      if (emailOk) setFormError('Escribe tu contraseña.');
      return;
    }
    setLoading(true);
    try {
      await signIn(trimmed, password);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'No se pudo iniciar sesión.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: t.bg }]}>
      <View pointerEvents="none" style={[s.glow, { backgroundColor: t.glow }]} />
      <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[s.scroll, wide && s.scrollWide]}
        >
          {wide ? (
            <View style={s.brandPanel}>
              <Brand large />
              <Text style={[s.headline, { color: t.text }]}>Tus sensores, vistos desde cualquier lugar.</Text>
              <View style={{ gap: space.md }}>
                {FEATURES.map((f) => (
                  <View key={f.icon} style={s.featureRow}>
                    <Feather name={f.icon} size={20} color={t.primary} accessibilityElementsHidden />
                    <Text style={[s.featureText, { color: t.textMuted }]}>{f.text}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <View style={{ marginBottom: space.lg }}>
              <Brand />
            </View>
          )}

          <View style={[s.card, { backgroundColor: t.surface, borderColor: t.border }]}>
            <Text accessibilityRole="header" style={[s.title, { color: t.text }]}>
              Inicia sesión
            </Text>
            <Text style={[s.subtitle, { color: t.textMuted }]}>Ingresa con tu cuenta para ver tus dispositivos.</Text>

            {formError ? (
              <View
                accessibilityRole="alert"
                accessibilityLiveRegion="assertive"
                style={[s.alert, { backgroundColor: t.dangerBg, borderColor: t.danger }]}
              >
                <Feather name="alert-circle" size={18} color={t.danger} accessibilityElementsHidden />
                <Text style={[s.alertText, { color: t.danger }]}>{formError}</Text>
              </View>
            ) : null}

            <View style={{ gap: space.md }}>
              <TextField
                label="Correo electrónico"
                value={email}
                onChangeText={setEmail}
                error={emailError}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="username"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                placeholder="nombre@empresa.com"
              />
              <TextField
                ref={passwordRef}
                label="Contraseña"
                value={password}
                onChangeText={setPassword}
                secret
                autoCapitalize="none"
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={submit}
              />
            </View>

            <PrimaryButton title={loading ? 'Entrando…' : 'Entrar'} onPress={submit} loading={loading} />
            <Text style={[s.help, { color: t.textMuted }]}>¿Problemas para ingresar? Contacta a tu administrador.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  glow: { position: 'absolute', top: -220, right: -180, width: 520, height: 520, borderRadius: 260, opacity: 0.35 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: space.md, maxWidth: 480, width: '100%', alignSelf: 'center' },
  scrollWide: { flexDirection: 'row', alignItems: 'center', maxWidth: 1080, gap: space.xxl, padding: space.xl },
  brandPanel: { flex: 1, gap: space.lg },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 4 },
  logo: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  brandName: { fontWeight: '800', letterSpacing: 0.5 },
  headline: { fontSize: 36, lineHeight: 44, fontWeight: '800' },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 4 },
  featureText: { fontSize: 16, flexShrink: 1 },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.lg, flexShrink: 0, width: '100%', maxWidth: 440 },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 15, lineHeight: 22, marginTop: -space.sm },
  alert: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.md, padding: space.md },
  alertText: { fontSize: 14, flexShrink: 1, fontWeight: '600' },
  help: { fontSize: 13, textAlign: 'center' },
});
