import { createContext, createElement, useContext, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

/**
 * Tokens semánticos por tema. Las pantallas nunca usan hex sueltos: leen `useTheme()`.
 * Contrastes medidos: texto sobre superficie ≥ 7:1; botón primario ≥ 5:1 en ambos temas.
 */
const dark = {
  bg: '#0A0F1C',
  surface: '#111A2B',
  surfaceMuted: '#0C1424',
  border: '#26344D',
  text: '#F1F5F9',
  textMuted: '#9FB0C8',
  primary: '#FB923C',
  onPrimary: '#1C0A00',
  danger: '#F87171',
  dangerBg: '#2A1216',
  success: '#34D399',
  warning: '#FBBF24',
  onHero: '#FFFFFF',
  scrim: 'rgba(10,15,28,0.55)',
  acento: '#1B2A47', // fondo de píldoras y avisos suaves (azul en oscuro)
  lienzo: '#0A0F1C', // fondo de las pantallas de la app (el login usa bg)
  bordeTarjeta: '#26344D',
  sombraSuave: 'none',
  brand: '#FB923C', // naranja de marca para iconos y gráficas (no para texto pequeño)
  glass: 'rgba(255,255,255,0.16)',
  glassBorder: 'rgba(255,255,255,0.55)',
  heroBg: '#2B1D10', // color mientras carga la foto
  heroAccent: '#FB923C', // iconos sobre la foto, claros en ambos temas
  shadow: '0 12px 32px rgba(15,23,42,0.14)',
};

const light: typeof dark = {
  bg: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceMuted: '#EEF1F5',
  border: '#CBD5E1',
  text: '#0B1220',
  textMuted: '#475569',
  primary: '#C2410C',
  onPrimary: '#FFFFFF',
  danger: '#B91C1C',
  dangerBg: '#FEE2E2',
  success: '#047857',
  warning: '#B45309',
  onHero: '#FFFFFF',
  scrim: 'rgba(10,15,28,0.55)',
  acento: '#FFEDD5', // naranja suave en claro
  lienzo: '#FBF8F5',
  bordeTarjeta: 'transparent',
  sombraSuave: '0 4px 24px rgba(194,65,12,0.08)',
  brand: '#F97316',
  glass: 'rgba(255,255,255,0.16)',
  glassBorder: 'rgba(255,255,255,0.55)',
  heroBg: '#2B1D10', // color mientras carga la foto
  heroAccent: '#FB923C', // iconos sobre la foto, claros en ambos temas
  shadow: '0 12px 32px rgba(15,23,42,0.14)',
};

export type Theme = typeof dark;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;
export const radius = { md: 12, lg: 20, xl: 24 } as const;

const ForcedLight = createContext(false);

/** Fuerza el tema claro en un árbol (el login es siempre claro, como el diseño de marca). */
export function ForceLightTheme({ children }: { children: ReactNode }) {
  return createElement(ForcedLight.Provider, { value: true }, children);
}

export type Modo = 'system' | 'light' | 'dark';
const ModoCtx = createContext<{ modo: Modo; setModo: (m: Modo) => void }>({ modo: 'system', setModo: () => undefined });

/** Deja al usuario elegir claro/oscuro; por defecto sigue al sistema. shortcut: no se guarda al recargar, guardar cuando haya perfil de usuario. */
export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const [modo, setModo] = useState<Modo>('system');
  const valor = useMemo(() => ({ modo, setModo }), [modo]);
  return createElement(ModoCtx.Provider, { value: valor }, children);
}

export const useModo = () => useContext(ModoCtx);

export function useTheme(): Theme {
  const forced = useContext(ForcedLight);
  const { modo } = useModo();
  const sistemaClaro = useColorScheme() === 'light';
  const claro = modo === 'system' ? sistemaClaro : modo === 'light';
  return forced || claro ? light : dark;
}
