import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useBarraWeb } from '../components/barraWeb';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ThemeModeProvider, useTheme } from '../constants/theme';
import { useMyriotaFonts } from '../screens/myriota/MyriotaUI';

function Routes() {
  const { status } = useAuth();
  const t = useTheme();
  useBarraWeb(t);

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
        <ActivityIndicator color={t.primary} size="large" accessibilityLabel="Cargando" />
      </View>
    );
  }
  const signedIn = status === 'signedIn';
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
      <Stack.Protected guard={signedIn} redirectTo="/login">
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn} redirectTo="/">
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  useMyriotaFonts(); // Inter, una sola vez; no bloquea el primer pintado
  return (
    <ThemeModeProvider>
      <AuthProvider>
        <StatusBar style="auto" />
        <Routes />
      </AuthProvider>
    </ThemeModeProvider>
  );
}
