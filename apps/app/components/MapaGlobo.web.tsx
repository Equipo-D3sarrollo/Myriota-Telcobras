import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Map as MapaML, Marker, Popup } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { PuntoMapa } from './MapaGlobo';

export type { PuntoMapa } from './MapaGlobo';

// OpenFreeMap: mapas gratuitos sin clave. shortcut: servidor público; para producción revisar sus
// condiciones o alojar los tiles propios.
const ESTILO = {
  claro: 'https://tiles.openfreemap.org/styles/positron',
  oscuro: 'https://tiles.openfreemap.org/styles/dark',
};
const COLOMBIA: [number, number] = [-74, 4.5];

/** Contenido del globo emergente con textContent: nunca innerHTML (S-09). */
function contenido(p: PuntoMapa): HTMLElement {
  const div = document.createElement('div');
  div.style.cssText = 'font: 14px system-ui, sans-serif; color: #0B1220; min-width: 180px';
  const titulo = document.createElement('strong');
  titulo.textContent = p.titulo;
  div.appendChild(titulo);
  for (const linea of p.detalle) {
    const l = document.createElement('div');
    l.textContent = linea;
    l.style.marginTop = '4px';
    div.appendChild(l);
  }
  return div;
}

// Colores de tierra sobre los estilos grises de OpenFreeMap: países en verde oliva, agua en azul marino.
const TIERRA = {
  claro: { tierra: '#8A9A5B', bosque: '#7A8A4E', ciudad: '#95A466', agua: '#1E3A5F', frontera: '#E8E4D0' },
  oscuro: { tierra: '#4B5320', bosque: '#424A1C', ciudad: '#525A26', agua: '#0B1F3A', frontera: '#9A9F7A' },
};

function colorear(m: MapaML, oscuro: boolean) {
  const c = oscuro ? TIERRA.oscuro : TIERRA.claro;
  const pintar = (id: string, prop: Parameters<MapaML['setPaintProperty']>[1], valor: string) => {
    if (m.getLayer(id)) m.setPaintProperty(id, prop, valor);
  };
  pintar('background', 'background-color', c.tierra);
  pintar('water', 'fill-color', c.agua);
  pintar('waterway', 'line-color', c.agua);
  for (const id of ['park', 'landuse_park', 'landcover_wood']) pintar(id, 'fill-color', c.bosque);
  pintar('landuse_residential', 'fill-color', c.ciudad);
  for (const capa of m.getStyle().layers ?? []) {
    if (capa.type === 'line' && capa.id.startsWith('boundary')) pintar(capa.id, 'line-color', c.frontera);
  }
}

/** Sobre el verde y el azul, las etiquetas grises no se leen: se pasan a blanco con borde oscuro. */
function textoClaro(m: MapaML) {
  for (const capa of m.getStyle().layers ?? []) {
    if (capa.type !== 'symbol' || !capa.layout?.['text-field']) continue;
    m.setPaintProperty(capa.id, 'text-color', '#FFFFFF');
    m.setPaintProperty(capa.id, 'text-halo-color', '#0A0F1C');
    m.setPaintProperty(capa.id, 'text-halo-width', 1.2);
  }
}

function pin(color: string, etiqueta: string): HTMLElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.setAttribute('aria-label', etiqueta);
  el.style.cssText =
    `width:22px;height:22px;border-radius:50%;border:3px solid #fff;background:${color};cursor:pointer;` +
    `box-shadow:0 0 0 6px ${color}40, 0 0 18px ${color};padding:0`;
  return el;
}

/** Globo 3D (MapLibre). Se carga solo al abrir la pestaña: la librería no entra en el arranque de la app. */
export function MapaGlobo({ puntos, oscuro, enfoque }: { puntos: PuntoMapa[]; oscuro: boolean; enfoque: string | null }) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaML | null>(null);
  const marcas = useRef(new Map<string, { marker: Marker; popup: Popup }>());
  const [error, setError] = useState(false);
  const [listo, setListo] = useState(false);
  const oscuroRef = useRef(oscuro);
  oscuroRef.current = oscuro;

  // Crear el mapa una vez.
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const ml = await import('maplibre-gl');
        if (!vivo || !caja.current) return;
        // MapLibre 6 carga su worker de un archivo aparte que Metro no empaqueta; lo copia el postinstall.
        ml.setWorkerUrl('/maplibre/maplibre-gl-worker.js');
        const m = new ml.Map({
          container: caja.current,
          style: oscuro ? ESTILO.oscuro : ESTILO.claro,
          center: COLOMBIA,
          zoom: 2.4,
          attributionControl: { compact: true },
        });
        m.addControl(new ml.NavigationControl({ visualizePitch: true }), 'top-left');
        m.on('style.load', () => {
          m.setProjection({ type: 'globe' });
          colorear(m, oscuroRef.current);
          textoClaro(m);
        });
        m.on('error', () => undefined); // un tile caído no debe tumbar la pantalla
        mapa.current = m;
        setListo(true);
      } catch {
        if (vivo) setError(true);
      }
    })();
    return () => {
      vivo = false;
      mapa.current?.remove();
      mapa.current = null;
      marcas.current.clear();
    };
    // El estilo inicial se toma una vez; los cambios de tema van en el efecto siguiente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tema claro u oscuro.
  useEffect(() => {
    mapa.current?.setStyle(oscuro ? ESTILO.oscuro : ESTILO.claro);
  }, [oscuro]);

  // Pines: se rehacen cuando cambian los puntos (son pocos).
  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    let cancelado = false;
    (async () => {
      const ml = await import('maplibre-gl');
      if (cancelado) return;
      for (const { marker } of marcas.current.values()) marker.remove();
      marcas.current.clear();
      for (const p of puntos) {
        const popup = new ml.Popup({ offset: 18, closeButton: true }).setDOMContent(contenido(p));
        const marker = new ml.Marker({ element: pin(p.color, p.titulo) }).setLngLat([p.lon, p.lat]).setPopup(popup).addTo(m);
        marcas.current.set(p.id, { marker, popup });
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [puntos, listo]);

  // Ir al punto elegido en el panel lateral.
  useEffect(() => {
    const m = mapa.current;
    const p = puntos.find((q) => q.id === enfoque);
    if (!m || !p) return;
    m.flyTo({ center: [p.lon, p.lat], zoom: 9, speed: 1.2 });
    const marca = marcas.current.get(p.id);
    if (marca && !marca.popup.isOpen()) marca.marker.togglePopup();
  }, [enfoque, puntos]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <div ref={caja} role="region" aria-label="Mapa con la ubicación de los dispositivos" style={{ position: 'absolute', inset: 0 }} />
      {error && (
        <View style={s.error}>
          <Text style={{ color: '#B91C1C', fontSize: 14 }}>No se pudo cargar el mapa. Revisa la conexión a internet.</Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  error: { position: 'absolute', top: 16, left: 16, right: 16, backgroundColor: '#FEE2E2', borderRadius: 12, padding: 12 },
});
