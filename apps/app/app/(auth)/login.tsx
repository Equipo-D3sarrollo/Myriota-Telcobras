import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  TextInput,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { PrimaryButton, TextField } from '../../components/ui';
import { HeroVideo } from '../../components/HeroVideo';
import { ForceLightTheme, radius, space, useTheme } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';

const FEATURES = [
  { icon: 'sun', text: 'Energía solar de cada sede en un solo tablero' },
  // UltraLite tarda horas: no prometer tiempo real.
  { icon: 'radio', text: 'Datos por satélite, donde no llega internet' },
  { icon: 'shield', text: 'Acceso protegido con sesión segura' },
] as const;

// Imágenes y video viven en apps/app/public (web). En nativo el panel ancho no se usa.
const WEB = Platform.OS === 'web';
const ORBITS = { uri: '/img/orbits.svg' };

// APK que el servidor publica en descargas/ (Caddyfile). En desarrollo no existe y el botón no aparece.
const APK = '/descargas/solora.apk';

/** Solo en la web: enlace a la APK de Android, visible únicamente si el servidor la tiene. */
function DescargarApk({ grande }: { grande?: boolean }) {
  const t = useTheme();
  const [hay, setHay] = useState(false);
  useEffect(() => {
    if (!WEB) return;
    let vivo = true;
    // Sin la APK, el servidor de desarrollo responde index.html con 200: se exige que no sea HTML.
    fetch(APK, { method: 'HEAD', cache: 'no-store' })
      .then((r) => vivo && setHay(r.ok && !(r.headers.get('content-type') ?? '').includes('text/html')))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);
  if (!hay) return null;
  return (
    <Pressable
      onPress={() => void Linking.openURL(APK)}
      accessibilityRole="link"
      accessibilityLabel="Descargar la app de Solora para Android"
      style={({ pressed }) => [s.apk, grande && { marginTop: space.lg }, { borderColor: t.border, backgroundColor: t.surface, opacity: pressed ? 0.85 : 1 }]}
    >
      <Feather name="download" size={grande ? 20 : 18} color={t.primary} accessibilityElementsHidden />
      <Text style={[s.apkText, { color: t.text }, grande && { fontSize: 16 }]}>Descargar app para Android</Text>
    </Pressable>
  );
}

function Brand({ large, onHero }: { large?: boolean; onHero?: boolean }) {
  const t = useTheme();
  return (
    <View style={s.brandRow}>
      <View style={[s.logo, { backgroundColor: t.primary }]}>
        <Feather name="radio" size={22} color={t.onPrimary} />
      </View>
      <Text
        accessibilityRole="header"
        style={[s.brandName, { color: onHero ? t.onHero : t.text, fontSize: large ? 28 : 22 }]}
      >
        Solora
      </Text>
    </View>
  );
}

function LoginContent() {
  const t = useTheme();
  const { signIn } = useAuth();
  const { width } = useWindowDimensions();
  const wide = WEB && width >= 900;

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

  const form = (
    <View style={[s.card, { backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }, wide && s.cardG]}>
      <Text accessibilityRole="header" style={[s.title, { color: t.text }, wide && s.titleG]}>
        Inicia sesión
      </Text>
      <Text style={[s.subtitle, { color: t.textMuted }, wide && s.subtitleG]}>Ingresa con tu cuenta para ver tus dispositivos.</Text>

      {formError ? (
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
          style={[s.alert, { backgroundColor: t.dangerBg, borderColor: t.danger, borderLeftWidth: 4 }]}
        >
          <Feather name="alert-circle" size={18} color={t.danger} accessibilityElementsHidden />
          <Text style={[s.alertText, { color: t.danger }]}>{formError}</Text>
        </View>
      ) : null}

      <View style={{ gap: wide ? space.lg - 4 : space.md }}>
        <TextField
          grande={wide}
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
          grande={wide}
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

      <PrimaryButton title={loading ? 'Entrando…' : 'Entrar'} onPress={submit} loading={loading} grande={wide} />
    </View>
  );

  const help = <Text style={[s.help, { color: t.textMuted }, wide && s.helpG]}>¿Problemas para ingresar? Escribe a centrodegestion@telcobras.com</Text>;

  const hero = (
    <>
      <Brand large onHero />
      <Text style={[s.headline, { color: t.onHero }, !wide && s.headlineSmall]}>
        Tus sensores, vistos desde cualquier lugar.
      </Text>
    </>
  );

  if (wide) {
    return (
      <View style={[s.split, { backgroundColor: t.bg }]}>
        <View style={[s.heroPanel, { backgroundColor: t.heroBg }]}>
          <HeroVideo />
          <View style={s.heroContent}>
            {hero}
            <View style={{ gap: space.md }}>
              {FEATURES.map((f) => (
                <View key={f.icon} style={s.featureRow}>
                  <Feather name={f.icon} size={24} color={t.heroAccent} accessibilityElementsHidden />
                  <Text style={[s.featureText, { color: t.onHero }]}>{f.text}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <View style={s.formPanel}>
          {/* Las órbitas cargan en diferido y no bloquean nada. */}
          <Image source={ORBITS} alt="" accessibilityLabel="" contentFit="cover" priority="low" style={StyleSheet.absoluteFill} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.formScroll}>
            {form}
            <DescargarApk grande />
            {help}
          </ScrollView>
        </View>
      </View>
    );
  }

  // Móvil: banda con video arriba, tarjeta de acceso debajo.
  return (
    <KeyboardAvoidingView style={[s.fill, { backgroundColor: t.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.mobileScroll}>
        <SafeAreaView edges={['top']} style={[s.mobileHero, { backgroundColor: t.heroBg }]}>
          <HeroVideo />
          <View style={s.mobileHeroContent}>{hero}</View>
        </SafeAreaView>
        <View style={s.mobileForm}>
          {WEB && <Image source={ORBITS} alt="" accessibilityLabel="" contentFit="cover" priority="low" style={StyleSheet.absoluteFill} />}
          {form}
          <DescargarApk />
          {help}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export default function LoginScreen() {
  return (
    <ForceLightTheme>
      <LoginContent />
    </ForceLightTheme>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  mobileScroll: { flexGrow: 1 },
  mobileHero: { overflow: 'hidden', minHeight: 300, justifyContent: 'center' },
  mobileHeroContent: { gap: space.lg, padding: space.lg, paddingBottom: space.xxl },
  mobileForm: { flex: 1, overflow: 'hidden', alignItems: 'center', gap: space.lg, padding: space.lg, paddingTop: space.xl },
  headlineSmall: { fontSize: 30, lineHeight: 38 },
  split: { flex: 1, flexDirection: 'row' },
  heroPanel: { flex: 1, justifyContent: 'center', overflow: 'hidden' },
  heroContent: { gap: space.lg + 4, padding: space.xxl, maxWidth: 680 },
  formPanel: { flex: 1, overflow: 'hidden' },
  formScroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: space.xl },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 4 },
  logo: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  brandName: { fontWeight: '800', letterSpacing: 0.5 },
  headline: { fontSize: 52, lineHeight: 62, fontWeight: '800' },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 4 },
  featureText: { fontSize: 19, flexShrink: 1 },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.lg, width: '100%', maxWidth: 440 },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 15, lineHeight: 22, marginTop: -space.sm },
  alert: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.md, padding: space.md },
  alertText: { fontSize: 14, flexShrink: 1, fontWeight: '600' },
  help: { fontSize: 13, textAlign: 'center' },
  apk: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48, // objetivo táctil mínimo
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  apkText: { fontSize: 15, fontWeight: '600' },
  // Pantalla ancha: tarjeta y letras más grandes.
  cardG: { maxWidth: 540, padding: space.xl + 8, gap: space.lg + 4 },
  titleG: { fontSize: 32 },
  subtitleG: { fontSize: 17, lineHeight: 26 },
  helpG: { fontSize: 15, marginTop: space.md },
});
