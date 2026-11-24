/**
 * Web: Inter se declara con @font-face en public/index.html (WOFF2 recortado a latín, ~19 KB cada una,
 * font-display: swap). Los TTF del paquete pesan ~335 KB cada uno y no entran al bundle web.
 * Regenerar: python -m fontTools.subset <ttf> --unicodes=U+0000-00FF,U+2000-206F,U+20AC --flavor=woff2
 */
export function useMyriotaFonts() {
  return true;
}
