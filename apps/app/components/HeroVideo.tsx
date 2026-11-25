import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useTheme } from '../constants/theme';

// Los mismos archivos de la web (apps/app/public), empaquetados en la app: no gastan datos móviles.
const VIDEO = require('../public/video/hero.mp4');
const POSTER = require('../public/img/hero-poster.webp');

function Video() {
  const player = useVideoPlayer(VIDEO, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      nativeControls={false}
      // textureView: con surfaceView, Android puede dibujar el video encima de la capa oscura y del texto.
      surfaceType="textureView"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    />
  );
}

/** Video de fondo del login en Android e iOS. Con «reducir movimiento» activo queda solo el póster. */
export function HeroVideo() {
  const t = useTheme();
  const [reducir, setReducir] = useState<boolean | null>(null);
  useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceMotionEnabled().then((r) => vivo && setReducir(r), () => vivo && setReducir(false));
    return () => {
      vivo = false;
    };
  }, []);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image source={POSTER} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityLabel="" />
      {reducir === false && <Video />}
      {/* Capa oscura para que el texto se lea sobre cualquier escena. */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: t.scrim }]} />
    </View>
  );
}
