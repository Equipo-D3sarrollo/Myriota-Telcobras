import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';

/** Nativo: carga Inter desde el paquete. No bloquea: hasta que carga, se ve la fuente del sistema. */
export function useMyriotaFonts() {
  const [loaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  return loaded;
}
