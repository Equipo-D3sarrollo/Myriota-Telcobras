import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiPasadas } from './dispositivos';
import type { Pasada } from './pasadas';

/** Reloj que se actualiza solo: hace que "en 35 min" baje sin recargar. */
export function useAhora(ms = 30_000): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return ahora;
}

/**
 * Ventanas futuras del sitio. Se piden al abrir y cada 10 min (también reintenta si falló);
 * cuando se agotan las que había, se piden de nuevo.
 */
export function usePasadas() {
  const ahora = useAhora();
  const [lista, setLista] = useState<Pasada[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      setLista(await apiPasadas());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar las ventanas de satélite.');
    }
  }, []);

  useEffect(() => {
    void recargar();
    const id = setInterval(() => void recargar(), 10 * 60_000);
    return () => clearInterval(id);
  }, [recargar]);

  const futuras = useMemo(() => lista?.filter((p) => Date.parse(p.fin) > ahora) ?? null, [lista, ahora]);
  const agotadas = lista !== null && lista.length > 0 && futuras?.length === 0;
  useEffect(() => {
    if (agotadas) void recargar();
  }, [agotadas, recargar]);

  return { pasadas: futuras, error, recargar, ahora };
}
