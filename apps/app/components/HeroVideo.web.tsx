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
  // El video (~3 MB) se pide cuando la página ya cargó: mientras tanto se ve el póster y el login
  // queda usable antes (en móvil el video retrasaba la primera pintura completa varios segundos).
  const [cargar, setCargar] = useState(false);
  useEffect(() => {
    if (!auto) return;
    const empezar = () => setCargar(true);
    if (document.readyState === 'complete') {
      const id = setTimeout(empezar, 1500);
      return () => clearTimeout(id);
    }
    const alCargar = () => setTimeout(empezar, 1500);
    window.addEventListener('load', alCargar, { once: true });
    return () => window.removeEventListener('load', alCargar);
  }, [auto]);

  // React no pone el atributo muted en el HTML y el navegador bloquea el autoplay: se fija a mano y se arranca.
  // Al salir del login el componente se desmonta: se corta la descarga y se libera el video.
  useEffect(() => {
    const v = ref.current;
    if (!v || !cargar) return;
    v.muted = true;
    v.play().catch(() => undefined);
    return () => {
      v.pause();
      v.removeAttribute('src');
      v.load();
    };
  }, [cargar]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <video
        ref={ref}
        src={cargar ? VIDEO : undefined}
        poster={POSTER}
        autoPlay={cargar}
        preload={cargar ? 'auto' : 'none'}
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
