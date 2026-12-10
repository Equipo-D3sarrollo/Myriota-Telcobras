import { z } from 'zod';
import {
  decodificarInversor,
  decodificarTracker,
  esMensajeInversor,
  type LecturaInversor,
  type LecturaTracker,
} from '@myriota/contracts';

const cuerpoSchema = z.object({ Data: z.string() });
const datosSchema = z.object({
  Packets: z.array(z.object({ Timestamp: z.number(), TerminalId: z.string(), Value: z.string() })),
});

export interface LecturaGuardable extends LecturaTracker {
  terminalId: string;
  valorHex: string;
}
export interface LecturaInversorGuardable extends LecturaInversor {
  terminalId: string;
  valorHex: string;
}
export interface Rechazo {
  terminalId: string | null;
  valorHex: string | null;
  motivo: string;
  detalle: string;
}

/** Interpreta el cuerpo crudo de un POST de Myriota. No toca la base. */
export function procesarCuerpo(cuerpo: string, ahora = new Date()) {
  const lecturas: LecturaGuardable[] = [];
  const lecturasInversor: LecturaInversorGuardable[] = [];
  const rechazos: Rechazo[] = [];
  const cuerpoInvalido = (detalle: string) => {
    rechazos.push({ terminalId: null, valorHex: null, motivo: 'CUERPO_INVALIDO', detalle });
    return { lecturas, lecturasInversor, rechazos };
  };

  let paquetes: z.infer<typeof datosSchema>['Packets'];
  try {
    // `Data` es un JSON dentro del JSON (docs/referencia/myriota-api.md).
    paquetes = datosSchema.parse(JSON.parse(cuerpoSchema.parse(JSON.parse(cuerpo)).Data)).Packets;
  } catch (e) {
    return cuerpoInvalido(e instanceof Error ? e.message.slice(0, 200) : 'no se pudo leer');
  }

  for (const p of paquetes) {
    const valorHex = p.Value.toLowerCase();
    // El firmware del inversor (firmware/inversor-ceiba) marca sus mensajes con tipo 0xE1 y CRC-8.
    const r = esMensajeInversor(p.Value) ? decodificarInversor(p.Value, { ahora }) : decodificarTracker(p.Value, { ahora });
    if (!r.ok) {
      rechazos.push({ terminalId: p.TerminalId, valorHex: p.Value, motivo: r.motivo, detalle: r.detalle });
    } else if ('energiaFvWh' in r.lectura) {
      lecturasInversor.push({ ...r.lectura, terminalId: p.TerminalId, valorHex });
    } else {
      lecturas.push({ ...r.lectura, terminalId: p.TerminalId, valorHex });
    }
  }
  return { lecturas, lecturasInversor, rechazos };
}
