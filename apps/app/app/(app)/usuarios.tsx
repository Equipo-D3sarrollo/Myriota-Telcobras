import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Card, Chip, Opcion } from '../../components/panel';
import { PrimaryButton, TextField } from '../../components/ui';
import { radius, space, useTheme } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { ROL_ETIQUETA, type Rol } from '../../services/auth';
import { apiDispositivos, type Dispositivo } from '../../services/dispositivos';
import { apiCambiarUsuario, apiCrearUsuario, apiUsuarios, type Usuario } from '../../services/usuarios';

const NOTA_ROL: Record<Rol, string> = {
  admin: 'Acceso a todo: usuarios, dispositivos e informes.',
  usuario: 'Escuela o kiosco: ve y descarga solo los dispositivos que le asignes.',
  cnm: 'Ve y descarga informes de todos los dispositivos. No gestiona nada.',
};

interface Borrador {
  id: string | null; // null = cuenta nueva
  email: string;
  name: string;
  role: Rol;
  dispositivos: string[];
  password: string;
  isActive: boolean;
}
const VACIO: Borrador = { id: null, email: '', name: '', role: 'usuario', dispositivos: [], password: '', isActive: true };

/** Usuarios (solo admin): crear cuentas, cambiar rol, dispositivos asignados y desactivar. El servidor vuelve a comprobar el rol. */
export default function UsuariosScreen() {
  const t = useTheme();
  const { user } = useAuth();
  const [usuarios, setUsuarios] = useState<Usuario[] | null>(null);
  const [dispositivos, setDispositivos] = useState<Dispositivo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  const cargar = useCallback(() => {
    apiUsuarios().then(setUsuarios, (e) => setError(e instanceof Error ? e.message : 'No se pudieron cargar los usuarios.'));
  }, []);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    cargar();
    apiDispositivos().then(setDispositivos, () => setDispositivos([]));
  }, [cargar, user?.role]);

  if (user?.role !== 'admin') {
    return (
      <View style={s.content}>
        <Card titulo="Sin permiso">
          <Text style={[s.nota, { color: t.textMuted }]}>Solo un administrador puede gestionar usuarios.</Text>
        </Card>
      </View>
    );
  }

  const cambiar = (c: Partial<Borrador>) => setBorrador((b) => (b ? { ...b, ...c } : b));
  const nuevo = borrador?.id === null;
  const esYo = borrador?.id === user.id;

  async function guardar() {
    if (!borrador) return;
    setErrorForm(null);
    setGuardando(true);
    const datos = {
      name: borrador.name,
      role: borrador.role,
      dispositivos: borrador.role === 'usuario' ? borrador.dispositivos : [],
      ...(borrador.password ? { password: borrador.password } : {}),
    };
    try {
      if (borrador.id === null) await apiCrearUsuario({ ...datos, email: borrador.email, password: borrador.password });
      else await apiCambiarUsuario(borrador.id, { ...datos, ...(esYo ? {} : { isActive: borrador.isActive }) });
      setBorrador(null);
      cargar();
    } catch (e) {
      setErrorForm(e instanceof Error ? e.message : 'No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  }

  const ids = dispositivos.map((d) => d.terminalId);

  return (
    <ScrollView contentContainerStyle={s.content}>
      <View style={s.cabecera}>
        <View style={{ flex: 1, gap: space.xs }}>
          <Text accessibilityRole="header" style={[s.titulo, { color: t.text }]}>Usuarios</Text>
          <Text style={[s.nota, { color: t.textMuted }]}>Quién entra a la plataforma, con qué rol y qué dispositivos ve.</Text>
        </View>
        {!borrador && (
          <View style={{ minWidth: 180 }}>
            <PrimaryButton title="Nuevo usuario" onPress={() => { setErrorForm(null); setBorrador(VACIO); }} />
          </View>
        )}
      </View>

      {borrador && (
        <Card titulo={nuevo ? 'Nuevo usuario' : `Editar: ${borrador.name}`}>
          <TextField label="Nombre" value={borrador.name} onChangeText={(name) => cambiar({ name })} maxLength={120} />
          {nuevo ? (
            <TextField
              label="Correo"
              value={borrador.email}
              onChangeText={(email) => cambiar({ email })}
              autoCapitalize="none"
              keyboardType="email-address"
              maxLength={255}
            />
          ) : (
            <Text style={[s.nota, { color: t.textMuted }]}>Correo: {borrador.email} (no se puede cambiar)</Text>
          )}
          <TextField
            label={nuevo ? 'Contraseña (mínimo 12 caracteres)' : 'Nueva contraseña (déjala vacía para no cambiarla)'}
            value={borrador.password}
            onChangeText={(password) => cambiar({ password })}
            secret
            autoCapitalize="none"
            maxLength={200}
          />

          <Text style={[s.etiqueta, { color: t.text }]}>Rol</Text>
          {esYo && <Text style={[s.nota, { color: t.textMuted }]}>No puedes cambiar tu propio rol.</Text>}
          {(Object.keys(ROL_ETIQUETA) as Rol[]).map((r) => (
            <Opcion
              key={r}
              texto={ROL_ETIQUETA[r]}
              nota={NOTA_ROL[r]}
              elegida={borrador.role === r}
              onPress={() => !esYo && cambiar({ role: r })}
            />
          ))}

          {borrador.role === 'usuario' && (
            <>
              <Text style={[s.etiqueta, { color: t.text }]}>Dispositivos que puede ver</Text>
              {ids.length === 0 && <Text style={[s.nota, { color: t.textMuted }]}>Aún no hay dispositivos con lecturas.</Text>}
              {/* También se listan los asignados que todavía no tienen lecturas, para poder quitarlos. */}
              {[...new Set([...ids, ...borrador.dispositivos])].map((id) => {
                const elegida = borrador.dispositivos.includes(id);
                return (
                  <Opcion
                    key={id}
                    multiple
                    texto={`Módulo ${id}`}
                    elegida={elegida}
                    onPress={() =>
                      cambiar({ dispositivos: elegida ? borrador.dispositivos.filter((x) => x !== id) : [...borrador.dispositivos, id] })
                    }
                  />
                );
              })}
            </>
          )}

          {!nuevo && !esYo && (
            <Opcion
              multiple
              texto="Cuenta activa"
              nota="Si la desactivas, la persona pierde el acceso de inmediato."
              elegida={borrador.isActive}
              onPress={() => cambiar({ isActive: !borrador.isActive })}
            />
          )}

          {errorForm && (
            <Text accessibilityLiveRegion="polite" style={[s.error, { color: t.text, backgroundColor: t.dangerBg, borderLeftWidth: 3, borderLeftColor: t.danger }]}>
              {errorForm}
            </Text>
          )}
          <View style={s.acciones}>
            <Pressable
              onPress={() => setBorrador(null)}
              accessibilityRole="button"
              style={({ pressed }) => [s.secundario, { borderColor: t.border, opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[s.etiqueta, { color: t.text }]}>Cancelar</Text>
            </Pressable>
            <View style={{ flex: 1 }}>
              <PrimaryButton
                title={nuevo ? 'Crear usuario' : 'Guardar cambios'}
                onPress={() => void guardar()}
                loading={guardando}
                disabled={!borrador.name.trim() || (nuevo && (!borrador.email.trim() || borrador.password.length < 12))}
              />
            </View>
          </View>
        </Card>
      )}

      <Card titulo="Cuentas">
        {error && <Text style={{ color: t.danger }}>{error}</Text>}
        {usuarios === null && !error && <ActivityIndicator color={t.primary} />}
        {usuarios?.map((u) => (
          <View key={u.id} style={[s.fila, { backgroundColor: t.lienzo, opacity: u.isActive ? 1 : 0.6 }]}>
            <View style={{ flex: 1, gap: space.xs }}>
              <Text style={[s.fuerte, { color: t.text }]}>
                {u.name}
                {u.id === user.id ? ' (tú)' : ''}
              </Text>
              <Text style={[s.nota, { color: t.textMuted }]}>{u.email}</Text>
              <View style={s.chips}>
                <Chip texto={ROL_ETIQUETA[u.role]} color={t.primary} icono="shield" />
                {u.role === 'usuario' && <Chip texto={`${u.dispositivos.length} dispositivo(s)`} color={t.brand} icono="cpu" />}
                {!u.isActive && <Chip texto="Desactivada" color={t.danger} icono="slash" />}
              </View>
            </View>
            <Pressable
              onPress={() => {
                setErrorForm(null);
                setBorrador({ id: u.id, email: u.email, name: u.name, role: u.role, dispositivos: u.dispositivos, password: '', isActive: u.isActive });
              }}
              accessibilityRole="button"
              accessibilityLabel={`Editar a ${u.name}`}
              style={({ pressed }) => [s.editar, { backgroundColor: t.surface, opacity: pressed ? 0.6 : 1 }]}
            >
              <Feather name="edit-2" size={18} color={t.primary} />
            </Pressable>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  content: { padding: space.md, paddingTop: 0, gap: space.md, maxWidth: 880, width: '100%', alignSelf: 'center' },
  cabecera: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  titulo: { fontSize: 28, fontWeight: '800' },
  nota: { fontSize: 14, lineHeight: 20 },
  etiqueta: { fontSize: 15, fontWeight: '700' },
  fuerte: { fontSize: 16, fontWeight: '700' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, padding: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  editar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  acciones: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  secundario: { minHeight: 48, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center' },
  error: { fontSize: 14, padding: space.md, borderRadius: 4 },
});
