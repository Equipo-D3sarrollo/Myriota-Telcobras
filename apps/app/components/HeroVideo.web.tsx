import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../constants/theme';

// Archivos en apps/app/public. El video va sin audio y comprimido (~3 MB); el póster se ve al instante.
const VIDEO = '/video/hero.mp4';
const POSTER = '/img/hero-poster.webp';

/** Reducir movimiento, ahorro de datos o conexión 2G: no se descarga ni se reproduce el video; queda el póster. */
function evitarVideo(): boolean {
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !!conn?.saveData ||
    /2g$/.test(conn?.effectiveType ?? '')
  );
}

export function HeroVideo() {
  const t = useTheme();
  const ref = useRef<HTMLVideoElement>(null);
  const [auto] = useState(() => !evitarVideo());

  // React no pone el atributo muted en el HTML y el navegador bloquea el autoplay: se fija a mano y se arranca.
  // Al salir del login el componente se desmonta: se corta la descarga y se libera el video.
  useEffect(() => {
    const v = ref.current;
    if (!v || !auto) return;
    v.muted = true;
    v.play().catch(() => undefined);
    return () => {
      v.pause();
      v.removeAttribute('src');
      v.load();
    };
  }, [auto]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <video
        ref={ref}
        src={VIDEO}
        poster={POSTER}
        autoPlay={auto}
        preload={auto ? 'auto' : 'none'}
        muted
        loop
        playsInline
        disablePictureInPicture
        aria-hidden="true"
        tabIndex={-1}
        style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover' }}
      />
      {/* Capa oscura para que el texto se lea sobre cualquier escena. */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.scrim }]} />
    </View>
  );
}
