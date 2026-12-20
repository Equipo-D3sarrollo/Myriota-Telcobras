import { createContext, createElement, useContext, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

/**
 * Tokens semánticos por tema. Las pantallas nunca usan hex sueltos: leen `useTheme()`.
 * Contrastes medidos: texto sobre superficie ≥ 7:1; botón primario ≥ 5:1 en ambos temas.
 */
// Estilo «Sala de control»: grafito plano tipo SCADA, bordes finos, sin sombras ni brillos, naranja Solora como acento.
const dark = {
  esOscuro: true,
  bg: '#1C1F22',
  surface: '#24282C',
  surfaceMuted: '#1F2326',
  border: '#3A4046',
  text: '#E8EAEC',
  textMuted: '#A9B0B6',
  primary: '#F97316',
  onPrimary: '#1C1F22',
  teclaBorde: '#B4530F', // borde inferior del botón tipo tecla (se hunde al presionar)
  danger: '#E5675B',
  dangerBg: '#3A2220',
  success: '#5FB87A',
  warning: '#E8A33D',
  onHero: '#FFFFFF',
  scrim: 'rgba(20,22,24,0.6)',
  acento: '#2E2A27', // fondo de píldoras y avisos suaves
  lienzo: '#1C1F22', // fondo de las pantallas de la app (el login usa bg)
  bordeTarjeta: '#3A4046',
  sombraSuave: 'none',
  brand: '#F97316', // naranja de marca para iconos y gráficas (no para texto pequeño)
  glass: 'rgba(255,255,255,0.10)',
  glassBorder: 'rgba(255,255,255,0.35)',
  heroBg: '#2B1D10', // color mientras carga la foto
  heroAccent: '#FB923C', // iconos sobre la foto, claros en ambos temas
  shadow: 'none',
};

const light: typeof dark = {
  esOscuro: false,
  bg: '#EEF0F2',
  surface: '#FFFFFF',
  surfaceMuted: '#F2F3F5',
  border: '#C4CAD0',
  text: '#1C1F22',
  textMuted: '#4F5861',
  primary: '#C2410C',
  onPrimary: '#FFFFFF',
  teclaBorde: '#7C2D0A',
  danger: '#C0392B',
  dangerBg: '#FBE3E0',
  success: '#2E8B57',
  warning: '#B45309',
  onHero: '#FFFFFF',
  scrim: 'rgba(20,22,24,0.55)',
  acento: '#FBEDE4', // naranja suave en claro
  lienzo: '#E6E9EC',
  bordeTarjeta: '#C4CAD0',
  sombraSuave: 'none',
  brand: '#EA580C',
  glass: 'rgba(255,255,255,0.16)',
  glassBorder: 'rgba(255,255,255,0.55)',
  heroBg: '#2B1D10', // color mientras carga la foto
  heroAccent: '#FB923C', // iconos sobre la foto, claros en ambos temas
  shadow: 'none',
};

export type Theme = typeof dark;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;
export const radius = { md: 2, lg: 4, xl: 4 } as const; // Carbon: esquinas casi rectas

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

const ForcedDark = createContext(false);

/**
 * Zona de mando: la barra lateral, la barra superior y el cajón van siempre en grafito,
 * también en tema claro. Es lo que da carácter de «sala de control» al tema claro.
 */
export function ForceDarkTheme({ children }: { children: ReactNode }) {
  return createElement(ForcedDark.Provider, { value: true }, children);
}

/** Tema que eligió el usuario, sin contar las zonas forzadas (para el interruptor claro/oscuro). */
export function useEsOscuroElegido(): boolean {
  const { modo } = useModo();
  const sistemaClaro = useColorScheme() === 'light';
  return !(modo === 'system' ? sistemaClaro : modo === 'light');
}

export function useTheme(): Theme {
  const forced = useContext(ForcedLight);
  const forcedDark = useContext(ForcedDark);
  const oscuro = useEsOscuroElegido();
  if (forced) return light;
  return forcedDark || oscuro ? dark : light;
}
