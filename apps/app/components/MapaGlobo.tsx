import { Text, View } from 'react-native';

/** Punto del mapa: un dispositivo con ubicación conocida. */
export interface PuntoMapa {
  id: string;
  lat: number;
  lon: number;
  color: string;
  titulo: string;
  detalle: string[];
}

/** El globo 3D es solo para web (ver MapaGlobo.web.tsx); en la app nativa no se dibuja. */
export function MapaGlobo(_: { puntos: PuntoMapa[]; oscuro: boolean; enfoque: string | null }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Text style={{ textAlign: 'center' }}>El mapa está disponible en la versión web.</Text>
    </View>
  );
}
