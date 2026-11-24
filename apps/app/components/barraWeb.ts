import { useEffect } from 'react';
import { Platform } from 'react-native';
import type { Theme } from '../constants/theme';

const flecha = (color: string, d: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='8' height='8' viewBox='0 0 8 8'><path d='${d}' fill='none' stroke='${color}' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/></svg>`,
  )}")`;

/**
 * Barra de desplazamiento con la paleta del tema (solo web): carril suave en forma de píldora y
 * guía de color de marca con flechas arriba y abajo. Firefox no admite estilizarla tanto: ahí
 * solo cambia el color y el grosor.
 */
export function useBarraWeb(t: Theme) {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let el = document.getElementById('barra-tema') as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = 'barra-tema';
      document.head.appendChild(el);
    }
    // Guía suave: naranja de marca al 40 % (65 % al pasar el mouse); flechas en el naranja fuerte para que se vean.
    const guia = `${t.brand}66`;
    const arriba = flecha(t.primary, 'M1.5 5.5 4 3l2.5 2.5');
    const abajo = flecha(t.primary, 'M1.5 2.5 4 5l2.5-2.5');
    el.textContent = `
      * { scrollbar-width: thin; scrollbar-color: ${guia} ${t.acento}; }
      @supports selector(::-webkit-scrollbar) { * { scrollbar-width: auto; scrollbar-color: auto; } }
      ::-webkit-scrollbar { width: 12px; height: 12px; }
      ::-webkit-scrollbar-button { display: none; }
      ::-webkit-scrollbar-track { background: ${t.acento}; border-radius: 999px; margin: 4px; }
      ::-webkit-scrollbar-thumb {
        background: ${arriba} center top 6px / 8px no-repeat, ${abajo} center bottom 6px / 8px no-repeat, ${guia};
        border-radius: 999px; min-height: 44px;
      }
      ::-webkit-scrollbar-thumb:hover { background-color: ${t.brand}A6; }
      ::-webkit-scrollbar-corner { background: transparent; }
    `;
  }, [t]);
}
