import { useColorScheme } from 'react-native';

/**
 * Tokens semánticos por tema. Las pantallas nunca usan hex sueltos: leen `useTheme()`.
 * Contrastes medidos: texto sobre superficie ≥ 7:1; botón primario ≥ 5:1 en ambos temas.
 */
const dark = {
  bg: '#0A0F1C',
  glow: '#0E3A4F',
  surface: '#111A2B',
  surfaceMuted: '#0C1424',
  border: '#26344D',
  text: '#F1F5F9',
  textMuted: '#9FB0C8',
  primary: '#22D3EE',
  onPrimary: '#04121A',
  danger: '#F87171',
  dangerBg: '#2A1216',
  success: '#34D399',
};

const light: typeof dark = {
  bg: '#F2F6FB',
  glow: '#BFE6F0',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FAFC',
  border: '#CBD5E1',
  text: '#0B1220',
  textMuted: '#475569',
  primary: '#0E7490',
  onPrimary: '#FFFFFF',
  danger: '#B91C1C',
  dangerBg: '#FEE2E2',
  success: '#047857',
};

export type Theme = typeof dark;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;
export const radius = { md: 12, lg: 20 } as const;

export function useTheme(): Theme {
  return useColorScheme() === 'light' ? light : dark;
}
