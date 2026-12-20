import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Card, Chip, Opcion } from '../../components/panel';
import { PrimaryButton, TextField } from '../../components/ui';
import { radius, space, useTheme, type Theme } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { ROL_ETIQUETA } from '../../services/auth';
import { apiDispositivos, type Dispositivo } from '../../services/dispositivos';
import { haceCuanto } from '../../services/frescura';
import {
  apiCrearTicket,
  apiEstadoTicket,
  apiResponder,
  apiTicket,
  apiTickets,
  SOPORTE_EMAIL,
  type EstadoTicket,
  type Hilo,
  type Ticket,
} from '../../services/tickets';

type Icono = keyof typeof Feather.glyphMap;

/** El estado se dice con texto e icono. Para el admin, "abierto" significa que le toca responder. */
const ESTADO: Record<EstadoTicket, { texto: string; textoAdmin: string; icono: Icono; color: (t: Theme) => string }> = {
  abierto: { texto: 'Esperando a soporte', textoAdmin: 'Por responder', icono: 'clock', color: (t) => t.warning },
  respondido: { texto: 'Soporte respondió', textoAdmin: 'Esperando al usuario', icono: 'message-circle', color: (t) => t.success },
  cerrado: { texto: 'Resuelto', textoAdmin: 'Resuelto', icono: 'check-circle', color: (t) => t.textMuted },
};
const FILTROS: { valor: EstadoTicket | 'todos'; texto: string }[] = [
  { valor: 'abierto', texto: 'Por responder' },
  { valor: 'respondido', texto: 'Esperando al usuario' },
  { valor: 'cerrado', texto: 'Resueltos' },
  { valor: 'todos', texto: 'Todos' },
];

const fecha = (iso: string) =>
  new Date(iso).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' });

/** Soporte: consultas tipo ticket. Cualquier rol abre las suyas; el admin (Telcobras y soporte) responde y las cierra. */
export default function SoporteScreen() {
  const t = useTheme();
  const { user } = useAuth();
  const esAdmin = user?.role === 'admin';
  const { width } = useWindowDimensions();
  const wide = width >= 1100;

  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<EstadoTicket | 'todos'>(esAdmin ? 'abierto' : 'todos');
  const [abierto, setAbierto] = useState<string | null>(null); // id del ticket en pantalla
  const [nuevo, setNuevo] = useState(false);

  const cargar = useCallback(() => {
    apiTickets().then(setTickets, (e) => setError(e instanceof Error ? e.message : 'No se pudieron cargar las consultas.'));
  }, []);
  useEffect(cargar, [cargar]);

  const visibles = (tickets ?? []).filter((x) => filtro === 'todos' || x.estado === filtro);
  const pendientes = (tickets ?? []).filter((x) => x.estado === 'abierto').length;

  const lista = (
    <View style={{ gap: space.md }}>
      <View style={s.cabecera}>
        <View style={{ flex: 1, gap: space.xs }}>
          <Text accessibilityRole="header" style={[s.titulo, { color: t.text }]}>Soporte</Text>
          <Text style={[s.nota, { color: t.textMuted }]}>
            {esAdmin
              ? `${pendientes} consulta(s) por responder.`
              : 'Escríbenos tu consulta y te respondemos aquí mismo.'}
          </Text>
        </View>
        {!esAdmin && (
          <View style={{ minWidth: 180 }}>
            <PrimaryButton title="Nueva consulta" onPress={() => { setAbierto(null); setNuevo(true); }} />
          </View>
        )}
      </View>

      {esAdmin && (
        <View style={s.filtros} accessibilityRole="radiogroup">
          {FILTROS.map((f) => (
            <View key={f.valor} style={{ flexGrow: 1, minWidth: 150 }}>
              <Opcion texto={f.texto} elegida={filtro === f.valor} onPress={() => setFiltro(f.valor)} />
            </View>
          ))}
        </View>
      )}

      <Card>
        {error && <Text style={{ color: t.danger }}>{error}</Text>}
        {tickets === null && !error && <ActivityIndicator color={t.primary} />}
        {tickets && visibles.length === 0 && (
          <Text style={[s.nota, { color: t.textMuted }]}>{esAdmin ? 'No hay consultas en este grupo.' : 'Aún no has abierto consultas.'}</Text>
        )}
        {visibles.map((x) => {
          const e = ESTADO[x.estado];
          return (
            <Pressable
              key={x.id}
              onPress={() => { setNuevo(false); setAbierto(x.id); }}
              accessibilityRole="button"
              accessibilityLabel={`${x.asunto}, ${esAdmin ? e.textoAdmin : e.texto}`}
              style={({ pressed }) => [s.fila, { backgroundColor: abierto === x.id ? t.acento : t.lienzo, opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={{ flex: 1, gap: space.xs }}>
                <Text style={[s.fuerte, { color: t.text }]} numberOfLines={1}>{x.asunto}</Text>
                <Text style={[s.nota, { color: t.textMuted }]} numberOfLines={1}>
                  #{x.id}{esAdmin ? ` · ${x.autorNombre}` : ''} · {haceCuanto(x.actualizadoEn)}
                </Text>
                <Chip texto={esAdmin ? e.textoAdmin : e.texto} color={e.color(t)} icono={e.icono} />
              </View>
              <Feather name="chevron-right" size={20} color={t.textMuted} />
            </Pressable>
          );
        })}
      </Card>

      <Pressable onPress={() => void Linking.openURL(`mailto:${SOPORTE_EMAIL}`)} accessibilityRole="link" style={s.correo}>
        <Feather name="mail" size={16} color={t.primary} />
        <Text style={[s.nota, { color: t.textMuted }]}>
          ¿Prefieres correo? Escribe a <Text style={{ color: t.primary, fontWeight: '700' }}>{SOPORTE_EMAIL}</Text>
        </Text>
      </Pressable>
    </View>
  );

  const derecha = nuevo ? (
    <NuevoTicket
      onCancelar={() => setNuevo(false)}
      onCreado={(id) => { setNuevo(false); setAbierto(id); cargar(); }}
    />
  ) : abierto ? (
    <Conversacion key={abierto} id={abierto} esAdmin={esAdmin} onVolver={() => setAbierto(null)} onCambio={cargar} />
  ) : null;

  if (wide) {
    return (
      <View style={[s.dos, { padding: space.md, paddingTop: 0 }]}>
        <ScrollView style={{ width: 440, flexGrow: 0 }} contentContainerStyle={{ paddingBottom: space.md }}>{lista}</ScrollView>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: space.md }}>
          {derecha ?? (
            <Card>
              <Text style={[s.nota, { color: t.textMuted }]}>Elige una consulta para ver la conversación.</Text>
            </Card>
          )}
        </ScrollView>
      </View>
    );
  }
  return <ScrollView contentContainerStyle={s.content}>{derecha ?? lista}</ScrollView>;
}

function NuevoTicket({ onCancelar, onCreado }: { onCancelar: () => void; onCreado: (id: string) => void }) {
  const t = useTheme();
  const [asunto, setAsunto] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [terminalId, setTerminalId] = useState<string | null>(null);
  const [dispositivos, setDispositivos] = useState<Dispositivo[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiDispositivos().then(setDispositivos, () => setDispositivos([]));
  }, []);

  async function enviar() {
    setError(null);
    setEnviando(true);
    try {
      onCreado((await apiCrearTicket({ asunto, mensaje, terminalId })).id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo enviar la consulta.');
      setEnviando(false);
    }
  }

  return (
    <Card titulo="Nueva consulta" subtitulo="Cuéntanos qué pasa. Soporte te responde en esta misma pantalla.">
      <TextField label="Asunto" value={asunto} onChangeText={setAsunto} maxLength={120} placeholder="Ej.: El panel no muestra datos" />
      <TextField label="Mensaje" value={mensaje} onChangeText={setMensaje} maxLength={2000} multiline numberOfLines={5} />
      {dispositivos.length > 0 && (
        <>
          <Text style={[s.etiqueta, { color: t.text }]}>¿Sobre qué dispositivo? (opcional)</Text>
          <Opcion texto="Ninguno en particular" elegida={terminalId === null} onPress={() => setTerminalId(null)} />
          {dispositivos.map((d) => (
            <Opcion key={d.terminalId} texto={`Módulo ${d.terminalId}`} elegida={terminalId === d.terminalId} onPress={() => setTerminalId(d.terminalId)} />
          ))}
        </>
      )}
      {error && <Text accessibilityLiveRegion="polite" style={[s.error, { color: t.text, backgroundColor: t.dangerBg, borderLeftWidth: 3, borderLeftColor: t.danger }]}>{error}</Text>}
      <View style={s.acciones}>
        <Secundario texto="Cancelar" onPress={onCancelar} />
        <View style={{ flex: 1 }}>
          <PrimaryButton title="Enviar consulta" onPress={() => void enviar()} loading={enviando} disabled={asunto.trim().length < 3 || !mensaje.trim()} />
        </View>
      </View>
    </Card>
  );
}

function Conversacion({ id, esAdmin, onVolver, onCambio }: { id: string; esAdmin: boolean; onVolver: () => void; onCambio: () => void }) {
  const t = useTheme();
  const [hilo, setHilo] = useState<Hilo | null>(null);
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiTicket(id).then(setHilo, (e) => setError(e instanceof Error ? e.message : 'No se pudo abrir la consulta.'));
  }, [id]);

  async function accion(f: () => Promise<Hilo | void>) {
    setError(null);
    setOcupado(true);
    try {
      const r = await f();
      setHilo(r ?? (await apiTicket(id)));
      onCambio();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo completar la acción.');
    } finally {
      setOcupado(false);
    }
  }

  if (!hilo) {
    return (
      <Card>
        {error ? <Text style={{ color: t.danger }}>{error}</Text> : <ActivityIndicator color={t.primary} />}
        <Secundario texto="Volver" onPress={onVolver} />
      </Card>
    );
  }
  const { ticket, mensajes } = hilo;
  const e = ESTADO[ticket.estado];
  const cerrado = ticket.estado === 'cerrado';

  return (
    <Card
      titulo={ticket.asunto}
      subtitulo={`#${ticket.id} · ${fecha(ticket.creadoEn)}${ticket.terminalId ? ` · Módulo ${ticket.terminalId}` : ''}`}
      derecha={
        <Pressable onPress={onVolver} accessibilityRole="button" accessibilityLabel="Volver a la lista" style={[s.volver, { backgroundColor: t.lienzo }]}>
          <Feather name="x" size={20} color={t.text} />
        </Pressable>
      }
    >
      {esAdmin && (
        <View accessible style={[s.de, { backgroundColor: t.lienzo }]}>
          <Feather name="user" size={18} color={t.brand} />
          <View style={{ flex: 1 }}>
            <Text style={[s.mini, { color: t.textMuted }]}>CONSULTA DE</Text>
            <Text style={[s.fuerte, { color: t.text }]}>{ticket.autorNombre}</Text>
            <Text style={[s.nota, { color: t.textMuted }]}>
              {ticket.autorEmail} · {ROL_ETIQUETA[ticket.autorRol]}
            </Text>
          </View>
        </View>
      )}
      <Chip texto={esAdmin ? e.textoAdmin : e.texto} color={e.color(t)} icono={e.icono} />

      {mensajes.map((m) => (
        <View
          key={m.id}
          style={[
            s.burbuja,
            m.deSoporte ? { backgroundColor: t.acento, alignSelf: 'flex-start' } : { backgroundColor: t.lienzo, alignSelf: 'flex-end', borderColor: t.border, borderWidth: 1 },
          ]}
        >
          <Text style={[s.autor, { color: m.deSoporte ? t.primary : t.text }]}>
            {m.deSoporte ? `Soporte · ${m.autorNombre}` : m.autorNombre}
          </Text>
          <Text style={[s.mensaje, { color: t.text }]}>{m.texto}</Text>
          <Text style={[s.hora, { color: t.textMuted }]}>{fecha(m.creadoEn)}</Text>
        </View>
      ))}

      {cerrado ? (
        <Text style={[s.nota, { color: t.textMuted }]}>
          Esta consulta está resuelta. {esAdmin ? 'Puedes reabrirla si hace falta.' : 'Si necesitas más ayuda, abre una nueva.'}
        </Text>
      ) : (
        <TextField
          label={esAdmin ? 'Respuesta' : 'Tu mensaje'}
          value={texto}
          onChangeText={setTexto}
          maxLength={2000}
          multiline
          numberOfLines={4}
        />
      )}
      {error && <Text accessibilityLiveRegion="polite" style={[s.error, { color: t.text, backgroundColor: t.dangerBg, borderLeftWidth: 3, borderLeftColor: t.danger }]}>{error}</Text>}

      <View style={s.acciones}>
        {esAdmin && (
          <Secundario
            texto={cerrado ? 'Reabrir' : 'Marcar como resuelto'}
            onPress={() => void accion(async () => { await apiEstadoTicket(id, cerrado ? 'abierto' : 'cerrado'); })}
          />
        )}
        {!cerrado && (
          <View style={{ flex: 1, minWidth: 160 }}>
            <PrimaryButton
              title="Enviar"
              loading={ocupado}
              disabled={!texto.trim()}
              onPress={() => void accion(async () => { const r = await apiResponder(id, texto); setTexto(''); return r; })}
            />
          </View>
        )}
      </View>
    </Card>
  );
}

function Secundario({ texto, onPress }: { texto: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.secundario, { borderColor: t.border, opacity: pressed ? 0.6 : 1 }]}>
      <Text style={[s.etiqueta, { color: t.text }]}>{texto}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  content: { padding: space.md, paddingTop: 0, gap: space.md, maxWidth: 880, width: '100%', alignSelf: 'center' },
  dos: { flex: 1, flexDirection: 'row', gap: space.md },
  cabecera: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  titulo: { fontSize: 28, fontWeight: '800' },
  nota: { fontSize: 14, lineHeight: 20 },
  etiqueta: { fontSize: 15, fontWeight: '700' },
  fuerte: { fontSize: 16, fontWeight: '700' },
  filtros: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, padding: space.md },
  de: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 4, borderRadius: radius.lg, padding: space.md },
  mini: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  correo: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48 },
  volver: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  burbuja: { maxWidth: '85%', borderRadius: radius.lg, padding: space.md, gap: space.xs },
  autor: { fontSize: 13, fontWeight: '700' },
  mensaje: { fontSize: 15, lineHeight: 22 },
  hora: { fontSize: 12 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, alignItems: 'center' },
  secundario: { minHeight: 48, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center' },
  error: { fontSize: 14, padding: space.md, borderRadius: 4 },
});
